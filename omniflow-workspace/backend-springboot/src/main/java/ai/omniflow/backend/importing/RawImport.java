package ai.omniflow.backend.importing;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("raw_imports")
public record RawImport(
        @Id String id,
        String fileName,
        String accountId,
        Instant importedAt,
        int headerRow,
        List<String> headers,
        Map<String, String> mapping,
        List<Map<String, String>> rows,
        String status) {
}
