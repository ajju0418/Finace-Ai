package ai.omniflow.backend.transfer;

import java.math.BigDecimal;
import java.time.Instant;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("transfer_events")
public record TransferEvent(
        @Id String id,
        String debitTransactionId,
        String creditTransactionId,
        BigDecimal amount,
        long hoursApart,
        double confidence,
        String explanation,
        String status,
        Instant createdAt) {
}
