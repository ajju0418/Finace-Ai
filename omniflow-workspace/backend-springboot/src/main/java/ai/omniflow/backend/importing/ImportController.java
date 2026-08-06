package ai.omniflow.backend.importing;

import java.io.IOException;
import java.util.Map;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/imports")
public class ImportController {
    private final CsvParsingService parser;
    private final ImportService importService;

    public ImportController(CsvParsingService parser, ImportService importService) {
        this.parser = parser;
        this.importService = importService;
    }

    @PostMapping(path = "/preview", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public CsvPreview preview(@RequestPart("file") MultipartFile file) throws IOException {
        return parser.preview(parser.utf8(file.getBytes()));
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public RawImport upload(@RequestPart("file") MultipartFile file,
            @RequestPart("accountId") String accountId,
            @RequestPart("mapping") Map<String, String> mapping) throws IOException {
        return importService.importCsv(file.getOriginalFilename(), accountId, mapping, parser.utf8(file.getBytes()));
    }
}
