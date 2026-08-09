package ai.omniflow.backend.importing;

import java.util.List;
import java.util.Map;

public record CsvPreview(int headerRow, List<String> headers, List<Map<String, String>> sample, Map<String, String> meta) {
    public CsvPreview(int headerRow, List<String> headers, List<Map<String, String>> sample) {
        this(headerRow, headers, sample, Map.of());
    }
}
