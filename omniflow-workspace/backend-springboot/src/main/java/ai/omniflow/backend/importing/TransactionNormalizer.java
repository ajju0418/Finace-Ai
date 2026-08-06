package ai.omniflow.backend.importing;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Component;

import ai.omniflow.backend.transaction.Transaction;
import ai.omniflow.backend.transaction.TransactionType;

@Component
public class TransactionNormalizer {
    private static final List<DateTimeFormatter> DATES = List.of(
            DateTimeFormatter.ISO_LOCAL_DATE,
            DateTimeFormatter.ofPattern("dd/MM/yyyy"),
            DateTimeFormatter.ofPattern("dd-MM-yyyy"),
            DateTimeFormatter.ofPattern("dd MMM yyyy"),
            DateTimeFormatter.ofPattern("MM/dd/yyyy"));

    public Transaction normalize(Map<String, String> row, Map<String, String> mapping,
            String accountId, String importId) {
        LocalDateTime date = parseDate(value(row, mapping, "date")).atStartOfDay();
        String description = value(row, mapping, "description");
        String explicitType = optionalValue(row, mapping, "type").toUpperCase();
        String debit = optionalValue(row, mapping, "debit");
        String credit = optionalValue(row, mapping, "credit");
        String amountText = optionalValue(row, mapping, "amount");

        TransactionType type;
        BigDecimal amount;
        if (!debit.isBlank() && parseAmount(debit).signum() != 0) {
            type = TransactionType.DEBIT;
            amount = parseAmount(debit).abs();
        } else if (!credit.isBlank() && parseAmount(credit).signum() != 0) {
            type = TransactionType.CREDIT;
            amount = parseAmount(credit).abs();
        } else {
            amount = parseAmount(amountText);
            type = explicitType.contains("CREDIT") || explicitType.equals("CR") || amount.signum() > 0
                    ? TransactionType.CREDIT : TransactionType.DEBIT;
            amount = amount.abs();
        }
        return new Transaction(null, accountId, date, amount, type, description, "Uncategorized",
                "Pending AI review", false, "UNKNOWN", importId, null, false, row);
    }

    private String value(Map<String, String> row, Map<String, String> mapping, String key) {
        String result = optionalValue(row, mapping, key);
        if (result.isBlank()) {
            throw new IllegalArgumentException("Missing required mapped value: " + key);
        }
        return result;
    }

    private String optionalValue(Map<String, String> row, Map<String, String> mapping, String key) {
        String column = mapping.get(key);
        return column == null ? "" : row.getOrDefault(column, "").trim();
    }

    private BigDecimal parseAmount(String value) {
        String normalized = value.replaceAll("[₹,$£€\\s]", "").replace(",", "")
                .replace("(", "-").replace(")", "");
        if (normalized.isBlank()) {
            return BigDecimal.ZERO;
        }
        return new BigDecimal(normalized);
    }

    private LocalDate parseDate(String value) {
        for (DateTimeFormatter formatter : DATES) {
            try {
                return LocalDate.parse(value, formatter);
            } catch (DateTimeParseException ignored) {
                // Try the next known bank date format.
            }
        }
        throw new IllegalArgumentException("Unsupported transaction date: " + value);
    }
}
