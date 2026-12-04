package com.kidsandcloud.ecommerce.config;

import org.springframework.boot.autoconfigure.mongo.MongoClientSettingsBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.concurrent.TimeUnit;

@Configuration
public class MongoTimeoutConfig {

    /**
     * Prevents requests from hanging for 30 seconds if MongoDB is offline or slow.
     * Enforces a 2.5 second fail-fast cluster selection and socket timeout so that
     * backend fallback in-memory stores respond immediately without aborting the client connection.
     */
    @Bean
    public MongoClientSettingsBuilderCustomizer mongoTimeoutCustomizer() {
        return clientSettingsBuilder -> clientSettingsBuilder
                .applyToClusterSettings(cluster -> cluster.serverSelectionTimeout(2500, TimeUnit.MILLISECONDS))
                .applyToSocketSettings(socket -> socket
                        .connectTimeout(2500, TimeUnit.MILLISECONDS)
                        .readTimeout(3000, TimeUnit.MILLISECONDS));
    }
}
