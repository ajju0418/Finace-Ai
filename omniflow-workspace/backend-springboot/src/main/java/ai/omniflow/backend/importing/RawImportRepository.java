package ai.omniflow.backend.importing;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface RawImportRepository extends MongoRepository<RawImport, String> {
}
