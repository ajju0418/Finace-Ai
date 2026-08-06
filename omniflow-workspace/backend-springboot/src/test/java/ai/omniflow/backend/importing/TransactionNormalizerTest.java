package ai.omniflow.backend.importing;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.Map;

import org.junit.jupiter.api.Test;

import ai.omniflow.backend.transaction.Transaction;
import ai.omniflow.backend.transaction.TransactionType;

class TransactionNormalizerTest {
    private final TransactionNormalizer normalizer = new TransactionNormalizer();

    @Test
    void normalizesSeparateDebitAndCreditColumns() {
        Map<String, String> row = Map.of("Txn Date", "04/08/2026", "Details", "Coffee", "Dr", "₹1,250.50", "Cr", "");
        Map<String, String> mapping = Map.of("date", "Txn Date", "description", "Details", "debit", "Dr", "credit", "Cr");

        Transaction result = normalizer.normalize(row, mapping, "card", "import");

        assertThat(result.amount()).isEqualByComparingTo(new BigDecimal("1250.50"));
        assertThat(result.type()).isEqualTo(TransactionType.DEBIT);
        assertThat(result.occurredAt().toLocalDate().toString()).isEqualTo("2026-08-04");
    }
}
