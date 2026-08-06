package ai.omniflow.backend.transfer;

import org.springframework.data.mongodb.repository.MongoRepository;

public interface TransferEventRepository extends MongoRepository<TransferEvent, String> {
}
