package ai.omniflow.backend.transaction;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("transactions")
public record Transaction(
        @Id String id,
        @Indexed String accountId,
        @Indexed LocalDateTime occurredAt,
        BigDecimal amount,
        TransactionType type,
        String description,
        String mainCategory,
        String subCategory,
        boolean subscription,
        String habitFlag,
        String sourceImportId,
        String mergedTransferId,
        boolean excludedFromExpenses,
        Map<String, String> rawData) {

    public Transaction {
        rawData = rawData == null ? Map.of() : new LinkedHashMap<>(rawData);
    }

    public Transaction asMerged(String transferId) {
        return new Transaction(id, accountId, occurredAt, amount, type, description, mainCategory,
                subCategory, subscription, habitFlag, sourceImportId, transferId, true, rawData);
    }
}
