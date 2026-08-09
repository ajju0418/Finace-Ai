package ai.omniflow.backend.importing;

import ai.omniflow.backend.account.Account;
import ai.omniflow.backend.account.AccountRepository;
import ai.omniflow.backend.transaction.Transaction;
import ai.omniflow.backend.transaction.TransactionRepository;
import ai.omniflow.backend.transaction.TransactionType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.Reader;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;

@Service
public class ImportService {

    private final CsvParsingService parser;
    private final TransactionNormalizer normalizer;
    private final RawImportRepository imports;
    private final TransactionRepository transactions;
    private final AccountRepository accounts;

    public ImportService(CsvParsingService parser, TransactionNormalizer normalizer,
            RawImportRepository imports, TransactionRepository transactions, AccountRepository accounts) {
        this.parser = parser;
        this.normalizer = normalizer;
        this.imports = imports;
        this.transactions = transactions;
        this.accounts = accounts;
    }

    @Transactional
    public RawImport importCsv(String fileName, String accountId, Map<String, String> mapping, Reader reader) {
        String raw = parser.readRawContent(reader);
        char delimiter = parser.detectDelimiterPublic(raw);
        List<Map<String, String>> rows = parser.parseAll(new java.io.StringReader(raw));
        Map<String, String> meta = parser.extractMetaFromRaw(raw, delimiter);

        // Auto-enrich account from CSV header metadata
        accounts.findById(accountId).ifPresent(acc -> {
            String cardNo = meta.get("card no");
            String totalDue = meta.get("total amount due");
            String paymentDue = meta.get("payment due date");
            boolean changed = false;
            if (cardNo != null && (acc.getMaskedNumber() == null || acc.getMaskedNumber().isBlank())) {
                // Extract last 4 digits from "5268 73XX XXXX 8020"
                String[] parts = cardNo.trim().split("\\s+");
                acc.setMaskedNumber(parts[parts.length - 1]);
                changed = true;
            }
            if (totalDue != null) {
                try {
                    acc.setTotalDue(new BigDecimal(totalDue.replace(",", "").trim()));
                    changed = true;
                } catch (NumberFormatException ignored) {}
            }
            if (paymentDue != null && (acc.getName() == null || acc.getName().isBlank())) {
                acc.setName("HDFC Credit Card");
                changed = true;
            }
            if (changed) accounts.save(acc);
        });

        RawImport rawImport = new RawImport();
        rawImport.setFileName(fileName);
        rawImport.setAccountId(accountId);
        rawImport.setImportedAt(Instant.now());
        rawImport.setRowCount(rows.size());
        rawImport.setStatus("PROCESSING");
        RawImport saved = imports.save(rawImport);

        List<Transaction> normalized = rows.stream()
                .filter(row -> !normalizer.isSkippable(row, mapping))
                .map(row -> normalizer.normalize(row, mapping, accountId, saved.getId()))
                .toList();

        // Dedup: mark as duplicate if same account + date + amount + type already exists
        List<Transaction> existing = transactions.findByAccountIdOrderByOccurredAtDesc(accountId);
        List<Transaction> toSave = normalized.stream().map(tx -> {
            boolean isDup = existing.stream().anyMatch(e ->
                    e.getOccurredAt().equals(tx.getOccurredAt()) &&
                    e.getAmount().compareTo(tx.getAmount()) == 0 &&
                    e.getType() == tx.getType() &&
                    e.getDescription() != null &&
                    e.getDescription().equalsIgnoreCase(tx.getDescription()));
            if (isDup) tx.setDuplicate(true);
            return tx;
        }).toList();

        transactions.saveAll(toSave);

        // Cross-account dedup: bank payment matching credit card credit
        deduplicateCrossAccount();

        saved.setStatus("COMPLETED");
        return imports.save(saved);
    }

    /**
     * Marks credit card payment credits as duplicates when a matching bank debit exists
     * within 3 days for the same amount.
     */
    private void deduplicateCrossAccount() {
        List<Transaction> all = transactions.findByDuplicateFalseOrderByOccurredAtDesc();
        List<Transaction> debits = all.stream().filter(t -> t.getType() == TransactionType.DEBIT).toList();
        List<Transaction> credits = all.stream().filter(t -> t.getType() == TransactionType.CREDIT).toList();

        for (Transaction debit : debits) {
            for (Transaction credit : credits) {
                if (debit.getAccountId().equals(credit.getAccountId())) continue;
                if (debit.getAmount().compareTo(credit.getAmount()) != 0) continue;
                long daysDiff = Math.abs(debit.getOccurredAt().toEpochDay() - credit.getOccurredAt().toEpochDay());
                if (daysDiff > 3) continue;
                boolean isPayment = isTransferDescription(debit.getDescription()) || isTransferDescription(credit.getDescription());
                if (isPayment) {
                    credit.setDuplicate(true);
                    transactions.save(credit);
                }
            }
        }
    }

    private boolean isTransferDescription(String desc) {
        if (desc == null) return false;
        String d = desc.toLowerCase();
        return d.contains("card payment") || d.contains("cc bill") || d.contains("thank you")
                || d.contains("credit card") || d.contains("bill payment");
    }
}
