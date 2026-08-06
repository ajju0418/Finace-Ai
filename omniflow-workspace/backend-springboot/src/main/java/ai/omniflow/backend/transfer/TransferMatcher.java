package ai.omniflow.backend.transfer;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Service;

import ai.omniflow.backend.transaction.Transaction;
import ai.omniflow.backend.transaction.TransactionType;

@Service
public class TransferMatcher {
    public List<TransferCandidate> findCandidates(List<Transaction> transactions) {
        List<TransferCandidate> candidates = new ArrayList<>();
        List<Transaction> debits = transactions.stream().filter(t -> t.type() == TransactionType.DEBIT).toList();
        List<Transaction> credits = transactions.stream().filter(t -> t.type() == TransactionType.CREDIT).toList();
        for (Transaction debit : debits) {
            for (Transaction credit : credits) {
                long hours = Math.abs(Duration.between(debit.occurredAt(), credit.occurredAt()).toHours());
                if (!debit.accountId().equals(credit.accountId())
                        && debit.amount().compareTo(credit.amount()) == 0 && hours <= 48) {
                    double descriptionSignal = transferLanguage(debit.description()) || transferLanguage(credit.description())
                            ? 0.18 : 0.0;
                    double timeSignal = 0.17 * (1.0 - (hours / 49.0));
                    candidates.add(new TransferCandidate(debit, credit, hours,
                            Math.min(0.99, 0.65 + descriptionSignal + timeSignal)));
                }
            }
        }
        return candidates;
    }

    private boolean transferLanguage(String description) {
        String value = description.toLowerCase();
        return value.contains("card payment") || value.contains("cc bill") || value.contains("thank you")
                || value.contains("transfer") || value.contains("credit card");
    }
}
