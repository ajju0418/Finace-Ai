package ai.omniflow.backend.importing;

import java.io.Reader;
import java.time.Instant;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;

import ai.omniflow.backend.transaction.Transaction;
import ai.omniflow.backend.transaction.TransactionRepository;

@Service
public class ImportService {
    private final CsvParsingService parser;
    private final TransactionNormalizer normalizer;
    private final RawImportRepository imports;
    private final TransactionRepository transactions;

    public ImportService(CsvParsingService parser, TransactionNormalizer normalizer,
            RawImportRepository imports, TransactionRepository transactions) {
        this.parser = parser;
        this.normalizer = normalizer;
        this.imports = imports;
        this.transactions = transactions;
    }

    public RawImport importCsv(String fileName, String accountId, Map<String, String> mapping, Reader reader) {
        List<Map<String, String>> rows = parser.parseAll(reader);
        RawImport draft = new RawImport(null, fileName, accountId, Instant.now(), 0,
                rows.isEmpty() ? List.of() : List.copyOf(rows.getFirst().keySet()), mapping, rows, "NORMALIZING");
        RawImport saved = imports.save(draft);
        List<Transaction> normalized = rows.stream()
                .map(row -> normalizer.normalize(row, mapping, accountId, saved.id()))
                .toList();
        transactions.saveAll(normalized);
        return imports.save(new RawImport(saved.id(), saved.fileName(), saved.accountId(), saved.importedAt(),
                saved.headerRow(), saved.headers(), saved.mapping(), saved.rows(), "COMPLETED"));
    }
}
