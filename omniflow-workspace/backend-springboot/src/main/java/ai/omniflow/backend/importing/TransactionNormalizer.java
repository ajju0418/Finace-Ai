package ai.omniflow.backend.importing;

import ai.omniflow.backend.transaction.Transaction;
import ai.omniflow.backend.transaction.TransactionType;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
public class TransactionNormalizer {

    private static final List<DateTimeFormatter> DATE_FORMATS = List.of(
            DateTimeFormatter.ISO_LOCAL_DATE,
            DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm:ss"),
            DateTimeFormatter.ofPattern("dd/MM/yyyy"),
            DateTimeFormatter.ofPattern("dd-MM-yyyy"),
            DateTimeFormatter.ofPattern("d/M/yyyy"),
            DateTimeFormatter.ofPattern("dd MMM yyyy"),
            DateTimeFormatter.ofPattern("MM/dd/yyyy"),
            DateTimeFormatter.ofPattern("dd-MMM-yyyy"),
            DateTimeFormatter.ofPattern("yyyy/MM/dd"));

    // Cashback patterns: "cashback Rs.50", "reward 120 pts", "CB 45.00"
    private static final Pattern CASHBACK_PATTERN = Pattern.compile(
            "(?:cashback|cash back|cb|reward|rewards|points earned)[^\\d]*(\\d+(?:\\.\\d{1,2})?)",
            Pattern.CASE_INSENSITIVE);

    public boolean isSkippable(Map<String, String> row, Map<String, String> mapping) {
        String dateCol = mapping.get("date");
        String descCol = mapping.get("description");
        String dateVal = dateCol != null ? row.getOrDefault(dateCol, "").trim() : "";
        String descVal = descCol != null ? row.getOrDefault(descCol, "").trim() : "";
        return dateVal.isBlank() || descVal.isBlank();
    }

    public Transaction normalize(Map<String, String> row, Map<String, String> mapping,
            String accountId, String importId) {

        LocalDate date = parseDate(mapped(row, mapping, "date"));
        String description = mapped(row, mapping, "description");
        String debitRaw = optMapped(row, mapping, "debit");
        String creditRaw = optMapped(row, mapping, "credit");
        String amountRaw = optMapped(row, mapping, "amount");
        String typeRaw = optMapped(row, mapping, "type").toUpperCase();

        TransactionType type;
        BigDecimal amount;

        if (!debitRaw.isBlank() && parseAmount(debitRaw).signum() != 0) {
            type = TransactionType.DEBIT;
            amount = parseAmount(debitRaw).abs();
        } else if (!creditRaw.isBlank() && parseAmount(creditRaw).signum() != 0) {
            type = TransactionType.CREDIT;
            amount = parseAmount(creditRaw).abs();
        } else {
            amount = parseAmount(amountRaw).abs();
            type = typeRaw.contains("CR") || typeRaw.contains("CREDIT") ? TransactionType.CREDIT : TransactionType.DEBIT;
        }

        String category = categorize(description, type);
        // For HDFC: cashback rows are CREDIT entries whose description IS the cashback label
        // The amount itself is the cashback value
        BigDecimal cashback = isCashbackRow(description, type)
                ? amount
                : extractCashback(description);

        Transaction tx = new Transaction();
        tx.setAccountId(accountId);
        tx.setOccurredAt(date);
        tx.setAmount(amount);
        tx.setType(type);
        tx.setDescription(description);
        tx.setCategory(category);
        tx.setCashback(cashback);
        tx.setDuplicate(false);
        tx.setSourceImportId(importId);
        return tx;
    }

    public String categorize(String description, TransactionType type) {
        if (description == null) return "Other";
        String d = description.toLowerCase();

        if (matches(d, "salary", "payroll", "pay credit", "wages")) return "Income";
        if (matches(d, "swiggy", "zomato", "restaurant", "cafe", "food", "pizza", "burger", "hotel", "dining")) return "Food & Dining";
        if (matches(d, "uber", "ola", "rapido", "metro", "bus", "fuel", "petrol", "diesel", "irctc", "railway", "flight", "air india", "indigo")) return "Transport";
        if (matches(d, "amazon", "flipkart", "myntra", "ajio", "shopping", "mall", "store", "mart")) return "Shopping";
        if (matches(d, "netflix", "spotify", "prime", "hotstar", "youtube", "gaming", "movie", "cinema", "entertainment")) return "Entertainment";
        if (matches(d, "electricity", "water", "gas", "broadband", "internet", "mobile", "recharge", "bill", "utility")) return "Utilities";
        if (matches(d, "rent", "housing", "maintenance", "society")) return "Housing";
        if (matches(d, "hospital", "pharmacy", "medical", "doctor", "health", "clinic", "apollo", "medplus")) return "Healthcare";
        if (matches(d, "school", "college", "course", "education", "tuition", "udemy", "coursera")) return "Education";
        if (matches(d, "mutual fund", "sip", "investment", "stocks", "zerodha", "groww", "nps", "ppf")) return "Investments";
        if (matches(d, "atm", "cash withdrawal")) return "Cash";
        if (matches(d, "transfer", "neft", "imps", "upi", "rtgs")) return type == TransactionType.CREDIT ? "Transfer In" : "Transfer Out";
        if (matches(d, "cashback", "reward", "refund", "reversal")) return "Cashback / Refund";
        return "Other";
    }

    private boolean isCashbackRow(String description, TransactionType type) {
        if (description == null || type != TransactionType.CREDIT) return false;
        String d = description.toLowerCase();
        return d.contains("cashback") || d.contains("cash back") || d.contains("reward");
    }

    private boolean matches(String text, String... keywords) {
        for (String kw : keywords) {
            if (text.contains(kw)) return true;
        }
        return false;
    }

    private BigDecimal extractCashback(String description) {
        if (description == null) return BigDecimal.ZERO;
        Matcher m = CASHBACK_PATTERN.matcher(description);
        if (m.find()) {
            try {
                return new BigDecimal(m.group(1));
            } catch (NumberFormatException ignored) {}
        }
        return BigDecimal.ZERO;
    }

    private String mapped(Map<String, String> row, Map<String, String> mapping, String key) {
        String col = mapping.get(key);
        if (col == null || !row.containsKey(col)) throw new IllegalArgumentException("Missing mapping for: " + key);
        String val = row.get(col).trim();
        if (val.isBlank()) throw new IllegalArgumentException("Empty value for: " + key);
        return val;
    }

    private String optMapped(Map<String, String> row, Map<String, String> mapping, String key) {
        String col = mapping.get(key);
        return col == null ? "" : row.getOrDefault(col, "").trim();
    }

    private BigDecimal parseAmount(String value) {
        String clean = value.replaceAll("[₹,$£€\\s]", "").replace(",", "")
                .replace("(", "-").replace(")", "");
        if (clean.isBlank()) return BigDecimal.ZERO;
        try { return new BigDecimal(clean); } catch (NumberFormatException e) { return BigDecimal.ZERO; }
    }

    private LocalDate parseDate(String value) {
        for (DateTimeFormatter fmt : DATE_FORMATS) {
            try { return LocalDate.parse(value.trim(), fmt); } catch (DateTimeParseException ignored) {}
        }
        throw new IllegalArgumentException("Unsupported date format: " + value);
    }
}
