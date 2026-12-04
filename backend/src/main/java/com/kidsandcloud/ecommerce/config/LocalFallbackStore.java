package com.kidsandcloud.ecommerce.config;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.type.CollectionType;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Function;

/**
 * Lightweight JSON fallback store used only when MongoDB is unavailable in local development,
 * keeping admin-created categories, subcategories, and products across server restarts.
 */
public final class LocalFallbackStore {
    private static final ObjectMapper MAPPER = new ObjectMapper()
            .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
    private static final Path DATA_DIR = Paths.get("local-data");

    private LocalFallbackStore() {
    }

    public static <T> Map<String, T> loadMap(String filename, Class<T> itemType, Function<T, String> idExtractor) {
        Map<String, T> map = new ConcurrentHashMap<>();
        try {
            Path file = DATA_DIR.resolve(filename);
            if (!Files.exists(file)) {
                return map;
            }
            CollectionType listType = MAPPER.getTypeFactory().constructCollectionType(List.class, itemType);
            List<T> items = MAPPER.readValue(file.toFile(), listType);
            if (items != null) {
                for (T item : items) {
                    if (item == null) continue;
                    String id = idExtractor.apply(item);
                    if (id != null && !id.isEmpty()) {
                        map.put(id, item);
                    }
                }
            }
        } catch (Exception e) {
            System.err.println("[LocalFallbackStore] Failed to load " + filename + ": " + e.getMessage());
        }
        return map;
    }

    public static synchronized <T> void saveCollection(String filename, Collection<T> items) {
        try {
            Files.createDirectories(DATA_DIR);
            Path file = DATA_DIR.resolve(filename);
            MAPPER.writerWithDefaultPrettyPrinter().writeValue(file.toFile(), new ArrayList<>(items));
        } catch (Exception e) {
            System.err.println("[LocalFallbackStore] Failed to save " + filename + ": " + e.getMessage());
        }
    }
}
