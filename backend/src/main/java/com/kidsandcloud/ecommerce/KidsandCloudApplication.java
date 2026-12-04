package com.kidsandcloud.ecommerce;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class KidsandCloudApplication {

    public static void main(String[] args) {
        SpringApplication.run(KidsandCloudApplication.class, args);
        System.out.println("=================================================================");
        System.out.println("  🌸 KIDSANDCLOUD BACKEND STARTED SUCCESSFULLY ON :8080      ");
        System.out.println("  REST Endpoints: http://localhost:8080/api/products             ");
        System.out.println("  Health Check:   http://localhost:8080/api/health               ");
        System.out.println("=================================================================");
    }
}
