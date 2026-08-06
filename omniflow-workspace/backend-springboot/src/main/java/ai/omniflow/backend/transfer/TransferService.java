package ai.omniflow.backend.transfer;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Service;

import ai.omniflow.backend.ai.LocalAiService;
import ai.omniflow.backend.ai.TransferDecision;
import ai.omniflow.backend.transaction.Transaction;
import ai.omniflow.backend.transaction.TransactionRepository;

@Service
public class TransferService {
    private final TransactionRepository transactions;
    private final TransferEventRepository transfers;
    private final TransferMatcher matcher;
    private final LocalAiService ai;

    public TransferService(TransactionRepository transactions, TransferEventRepository transfers,
            TransferMatcher matcher, LocalAiService ai) {
        this.transactions = transactions;
        this.transfers = transfers;
        this.matcher = matcher;
        this.ai = ai;
    }

    public List<TransferEvent> analyze() {
        List<TransferEvent> results = new ArrayList<>();
        for (TransferCandidate candidate : matcher.findCandidates(transactions.findAll())) {
            TransferDecision decision = ai.verifyTransfer(candidate);
            String status = decision.match() && decision.confidence() >= 0.80 ? "MERGED" : "REVIEW";
            TransferEvent event = transfers.save(new TransferEvent(null, candidate.debit().id(),
                    candidate.credit().id(), candidate.debit().amount(), candidate.hoursApart(),
                    decision.confidence(), decision.explanation(), status, Instant.now()));
            if ("MERGED".equals(status)) {
                Transaction debit = candidate.debit().asMerged(event.id());
                Transaction credit = candidate.credit().asMerged(event.id());
                transactions.saveAll(List.of(debit, credit));
            }
            results.add(event);
        }
        return results;
    }
}
