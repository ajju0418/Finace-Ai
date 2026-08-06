package ai.omniflow.backend.ai;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.stereotype.Component;

import ai.omniflow.backend.transaction.Transaction;
import ai.omniflow.backend.transaction.TransactionRepository;

@Component
public class TransactionLookupTool {
    private final TransactionRepository transactions;

    public TransactionLookupTool(TransactionRepository transactions) {
        this.transactions = transactions;
    }

    @Tool(description = "Fetch transactions from MongoDB in a 48-hour window around an ISO-8601 date-time to verify debit and credit transfer matches")
    public List<Transaction> fetchTransferWindow(
            @ToolParam(description = "Center date and time in ISO-8601 format") String centerDateTime) {
        LocalDateTime center = LocalDateTime.parse(centerDateTime);
        return transactions.findByOccurredAtBetweenOrderByOccurredAtDesc(
                center.minusHours(48), center.plusHours(48));
    }
}
