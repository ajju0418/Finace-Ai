package ai.omniflow.backend.transfer;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import ai.omniflow.backend.transaction.Transaction;
import ai.omniflow.backend.transaction.TransactionType;

class TransferMatcherTest {
    private final TransferMatcher matcher = new TransferMatcher();

    @Test
    void matchesEqualCrossAccountPairInsideFortyEightHours() {
        LocalDateTime date = LocalDateTime.of(2026, 8, 1, 10, 0);
        Transaction debit = transaction("d1", "bank", date, TransactionType.DEBIT, "UPI/HDFC/CC-BILL");
        Transaction credit = transaction("c1", "card", date.plusHours(30), TransactionType.CREDIT,
                "CREDIT CARD PAYMENT THANK YOU");

        List<TransferCandidate> candidates = matcher.findCandidates(List.of(debit, credit));

        assertThat(candidates).hasSize(1);
        assertThat(candidates.getFirst().hoursApart()).isEqualTo(30);
        assertThat(candidates.getFirst().deterministicScore()).isGreaterThanOrEqualTo(0.80);
    }

    @Test
    void rejectsPairsOutsideWindowOrOnSameAccount() {
        LocalDateTime date = LocalDateTime.of(2026, 8, 1, 10, 0);
        Transaction debit = transaction("d1", "bank", date, TransactionType.DEBIT, "BILL");
        Transaction lateCredit = transaction("c1", "card", date.plusHours(49), TransactionType.CREDIT, "PAYMENT");
        Transaction sameAccount = transaction("c2", "bank", date.plusHours(1), TransactionType.CREDIT, "PAYMENT");

        assertThat(matcher.findCandidates(List.of(debit, lateCredit, sameAccount))).isEmpty();
    }

    private Transaction transaction(String id, String account, LocalDateTime date, TransactionType type,
            String description) {
        return new Transaction(id, account, date, new BigDecimal("10000"), type, description,
                "", "", false, "", "test", null, false, Map.of());
    }
}
