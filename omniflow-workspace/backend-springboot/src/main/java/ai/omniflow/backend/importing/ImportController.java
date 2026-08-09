package ai.omniflow.backend.importing;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/imports")
public class ImportController {

    private final CsvParsingService parser;
    private final ImportService importService;
    private final RawImportRepository importRepository;
    private final ObjectMapper objectMapper;

    public ImportController(CsvParsingService parser, ImportService importService,
            RawImportRepository importRepository, ObjectMapper objectMapper) {
        this.parser = parser;
        this.importService = importService;
        this.importRepository = importRepository;
        this.objectMapper = objectMapper;
    }

    @GetMapping
    public List<RawImport> list() {
        return importRepository.findAllByOrderByImportedAtDesc();
    }

    @PostMapping(path = "/preview", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public CsvPreview preview(@RequestPart("file") MultipartFile file) throws IOException {
        return parser.preview(parser.utf8(file.getBytes()));
    }

    @SuppressWarnings("unchecked")
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public RawImport upload(
            @RequestPart("file") MultipartFile file,
            @RequestPart("accountId") String accountId,
            @RequestPart("mapping") String mappingJson) throws IOException {
        Map<String, String> mapping = objectMapper.readValue(mappingJson, Map.class);
        byte[] bytes = file.getBytes();
        return importService.importCsv(
                file.getOriginalFilename(), accountId, mapping, parser.utf8(bytes));
    }
}
