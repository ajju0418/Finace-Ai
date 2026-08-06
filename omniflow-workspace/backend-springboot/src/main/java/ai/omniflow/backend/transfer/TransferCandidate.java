package ai.omniflow.backend.transfer;

import ai.omniflow.backend.transaction.Transaction;

public record TransferCandidate(Transaction debit, Transaction credit, long hoursApart, double deterministicScore) {
}
