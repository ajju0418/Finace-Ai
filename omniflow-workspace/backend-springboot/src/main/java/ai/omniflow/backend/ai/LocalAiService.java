package ai.omniflow.backend.ai;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.converter.BeanOutputConverter;
import org.springframework.stereotype.Service;

import ai.omniflow.backend.transaction.Transaction;
import ai.omniflow.backend.transfer.TransferCandidate;

@Service
public class LocalAiService {
    private static final Logger log = LoggerFactory.getLogger(LocalAiService.class);
    private final ChatClient chatClient;
    private final TransactionLookupTool transactionLookupTool;

    public LocalAiService(ChatClient.Builder builder, TransactionLookupTool transactionLookupTool) {
        this.chatClient = builder.build();
        this.transactionLookupTool = transactionLookupTool;
    }

    public TransferDecision verifyTransfer(TransferCandidate candidate) {
        BeanOutputConverter<TransferDecision> converter = new BeanOutputConverter<>(TransferDecision.class);
        String prompt = """
                You are a private local finance reconciliation engine. Determine whether this debit and credit
                represent the same credit-card bill payment. Equal amount and different accounts are necessary.
                The events must occur within 48 hours. Return match=false if evidence is ambiguous.
                Debit: %s
                Credit: %s
                Deterministic score: %.2f
                %s
                """.formatted(candidate.debit(), candidate.credit(), candidate.deterministicScore(), converter.getFormat());
        log.info("OLLAMA_TRANSFER_PROMPT\n{}", prompt);
        try {
            String response = chatClient.prompt().user(prompt).tools(transactionLookupTool).call().content();
            TransferDecision decision = converter.convert(response);
            return decision == null ? fallback(candidate) : decision;
        } catch (RuntimeException exception) {
            log.warn("Local Ollama unavailable; using deterministic transfer decision: {}", exception.getMessage());
            return fallback(candidate);
        }
    }

    public ExpenseCategory categorize(Transaction transaction) {
        BeanOutputConverter<ExpenseCategory> converter = new BeanOutputConverter<>(ExpenseCategory.class);
        String prompt = """
                Categorize this financial transaction using concise personal-finance labels.
                The habitFlag must be one of HEALTHY, NEUTRAL, WATCH, RECURRING.
                Transaction: %s
                %s
                """.formatted(transaction, converter.getFormat());
        log.info("OLLAMA_CATEGORY_PROMPT\n{}", prompt);
        return converter.convert(chatClient.prompt().user(prompt).call().content());
    }

    private TransferDecision fallback(TransferCandidate candidate) {
        boolean match = candidate.deterministicScore() >= 0.80;
        return new TransferDecision(match, candidate.deterministicScore(),
                "Deterministic equal-amount, cross-account, 48-hour reconciliation");
    }
}
