package com.kidsandcloud.ecommerce.config;

import com.kidsandcloud.ecommerce.model.*;
import com.kidsandcloud.ecommerce.repository.*;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;

@Component
public class DataInitializer implements CommandLineRunner {

    private final ProductRepository productRepository;
    private final OrderRepository orderRepository;
    private final CategoryRepository categoryRepository;
    private final SubcategoryRepository subcategoryRepository;
    private final ShippingZoneRepository shippingZoneRepository;
    private final CouponRepository couponRepository;
    private final BlogRepository blogRepository;
    private final ReviewRepository reviewRepository;
    private final AnnouncementRepository announcementRepository;
    private final UserRepository userRepository;
    private final ComboConfigRepository comboConfigRepository;

    public DataInitializer(ProductRepository productRepository,
                           OrderRepository orderRepository,
                           CategoryRepository categoryRepository,
                           SubcategoryRepository subcategoryRepository,
                           ShippingZoneRepository shippingZoneRepository,
                           CouponRepository couponRepository,
                           BlogRepository blogRepository,
                           ReviewRepository reviewRepository,
                           AnnouncementRepository announcementRepository,
                           UserRepository userRepository,
                           @org.springframework.beans.factory.annotation.Autowired(required = false)
                           ComboConfigRepository comboConfigRepository) {
        this.productRepository = productRepository;
        this.orderRepository = orderRepository;
        this.categoryRepository = categoryRepository;
        this.subcategoryRepository = subcategoryRepository;
        this.shippingZoneRepository = shippingZoneRepository;
        this.couponRepository = couponRepository;
        this.blogRepository = blogRepository;
        this.reviewRepository = reviewRepository;
        this.announcementRepository = announcementRepository;
        this.userRepository = userRepository;
        this.comboConfigRepository = comboConfigRepository;
    }

    @Override
    public void run(String... args) {
        try {
            if (comboConfigRepository != null && comboConfigRepository.count() == 0) {
                seedDefaultComboConfigs();
            }
            System.out.println(">>> [KidsandCloud] Backend ready. Products: " + productRepository.count() 
                + ", Categories: " + categoryRepository.count() 
                + ", Subcategories: " + subcategoryRepository.count() 
                + ", Orders: " + orderRepository.count()
                + ", Combos: " + (comboConfigRepository != null ? comboConfigRepository.count() : 0));
        } catch (Throwable t) {
            System.err.println(">>> [KidsandCloud] MongoDB unavailable at startup (" + t.getMessage() + "). Running with in-memory fallbacks.");
        }
    }

    private void seedDefaultComboConfigs() {
        try {
            // Check if prod-7 exists or find first combo product
            Product comboProd = productRepository.findById("prod-7").orElse(null);
            if (comboProd == null) {
                List<Product> prods = productRepository.findAll();
                for (Product p : prods) {
                    if (p.getName() != null && (p.getName().toLowerCase().contains("combo") || "combos".equalsIgnoreCase(p.getCategory()))) {
                        comboProd = p;
                        break;
                    }
                }
            }

            if (comboProd != null) {
                ComboConfig defaultCombo = new ComboConfig(
                    "combo-default-1",
                    comboProd.getId(),
                    comboProd.getName(),
                    comboProd.getImage() != null ? comboProd.getImage() : comboProd.getImageUrl(),
                    4,
                    Arrays.asList(
                        "Newborn Kimono Bodysuit (0-3M)",
                        "Organic Cotton Footie Sleepsuit (3-6M)",
                        "Pastel Floral Romper (6-12M)",
                        "Baby Boy Ribbed Cotton Set (3-6M)",
                        "Baby Girl Frill Sleeve Frock (6-12M)",
                        "Maternity Nursing Dress - Pink Blossom (M)",
                        "Concealed Feeding A-Line Kurti - Sage (L)",
                        "Mom & Baby Matching Co-ord Set (XL)",
                        "Bamboo Cotton Swaddle Wrap",
                        "Baby Muslin Washcloths & Bibs Set",
                        "Pure Cotton Newborn Nappy Pack",
                        "Baby Shower Deluxe Gift Hamper"
                    ),
                    "Choose any 4 styles from our baby & mother collection for your combo",
                    true
                );
                defaultCombo.setCreatedAt(LocalDateTime.now().toString());
                defaultCombo.setUpdatedAt(LocalDateTime.now().toString());
                comboConfigRepository.save(defaultCombo);
                System.out.println(">>> [KidsandCloud] Seeded initial 4-in-1 combo configuration for product: " + comboProd.getName());
            }
        } catch (Exception e) {
            System.err.println(">>> [KidsandCloud] Could not seed default combo: " + e.getMessage());
        }
    }

    private void purgeMockDataFromDatabase() {
        try {
            // Delete sample categories
            List<String> mockCatIds = Arrays.asList("cat-1", "cat-2", "cat-3", "cat-4", "cat-5");
            for (String id : mockCatIds) {
                if (categoryRepository.existsById(id)) categoryRepository.deleteById(id);
            }
            // Delete sample subcategories
            List<String> mockSubIds = Arrays.asList("sub-1", "sub-2", "sub-3", "sub-4", "sub-5", "sub-6", "sub-7", "sub-8");
            for (String id : mockSubIds) {
                if (subcategoryRepository.existsById(id)) subcategoryRepository.deleteById(id);
            }
            // Delete sample coupons
            List<String> mockCoupIds = Arrays.asList("coup-1", "coup-2", "coup-3");
            for (String id : mockCoupIds) {
                if (couponRepository.existsById(id)) couponRepository.deleteById(id);
            }
            // Delete sample demo users
            List<String> mockUserIds = Arrays.asList("usr-1", "usr-2", "usr-3", "usr-4", "usr-5", "usr-6");
            for (String id : mockUserIds) {
                if (userRepository.existsById(id)) userRepository.deleteById(id);
            }
            // Delete sample products if any were seeded
            for (int i = 1; i <= 20; i++) {
                if (productRepository.existsById("prod-" + i)) productRepository.deleteById("prod-" + i);
            }
            System.out.println(">>> [KidsandCloud] Clean slate active: Verified zero mock data in database.");
        } catch (Exception e) {
            // If Mongo is offline, non-fatal
        }
    }

    private void seedProducts() {
        if (productRepository.count() == 0) {
            Product p1 = new Product(
                "prod-1",
                "Grandma's Authentic Sambar Powder (\u0baa\u0bbe\u0bb0\u0bae\u0bcd\u0baa\u0bb0\u0bbf\u0baf \u0b9a\u0bbe\u0bae\u0bcd\u0baa\u0bbe\u0bb0\u0bcd \u0baa\u0bca\u0b9f\u0bbf)",
                "masalas",
                "Traditional Masalas",
                "Sambar & Rasam Powders",
                "Single Item",
                Arrays.asList(
                    new WeightOption("100g", 65, 85, 30),
                    new WeightOption("250g", 150, 190, 70),
                    new WeightOption("500g", 285, 360, 135),
                    new WeightOption("1kg", 540, 690, 260)
                ),
                5.0, 248, "Bestseller", "\uD83C\uDF72",
                "Handcrafted with 14 aromatic spices sun-dried and gently roasted on traditional iron kadai. Brings unmatched aroma, golden color and authentic homestyle taste to everyday South Indian sambar.",
                "Coriander seeds, Guntur red chillies, Bengal gram, Toor dal, Cumin, Black pepper, Fenugreek, Mustard, Salem turmeric, Curry leaves, Asafoetida (Hing). 100% natural, no preservatives.",
                85, true
            );

            Product p2 = new Product(
                "prod-2",
                "Chettinad Pepper Chicken & Mutton Curry Masala",
                "masalas",
                "Traditional Masalas",
                "Chettinad Masalas",
                "Single Item",
                Arrays.asList(
                    new WeightOption("100g", 85, 110, 38),
                    new WeightOption("250g", 195, 249, 90),
                    new WeightOption("500g", 370, 480, 175),
                    new WeightOption("1kg", 699, 899, 330)
                ),
                4.9, 184, "Chef Choice", "\uD83C\uDF57",
                "Traditional Karaikudi Chettinad spice blend made with handpicked black peppercorns, kalpasi (stone flower), fennel seeds and roasted spices for rich, robust and spicy non-veg gravies.",
                "Tellicherry black pepper, Fennel seeds, Kalpasi (dagad phool), Star anise, Cinnamon, Cloves, Cardamom, Cumin, Coriander, Red chillies. No added MSG or artificial coloring.",
                60, true
            );

            Product p3 = new Product(
                "prod-3",
                "Traditional Mysore Rasam Powder (\u0bae\u0ba3\u0bae\u0ba3\u0b95\u0bcd\u0b95\u0bc1\u0bae\u0bcd \u0bb0\u0b9a\u0bae\u0bcd \u0baa\u0bca\u0b9f\u0bbf)",
                "masalas",
                "Traditional Masalas",
                "Sambar & Rasam Powders",
                "Single Item",
                Arrays.asList(
                    new WeightOption("100g", 70, 90, 32),
                    new WeightOption("250g", 160, 210, 75),
                    new WeightOption("500g", 310, 399, 145)
                ),
                4.9, 142, "Aromatic", "\uD83C\uDF72",
                "Fragrant and soothing rasam powder packed with digestive spices including cumin, black pepper, and coriander. Perfect for pepper rasam, tomato rasam, and garlic rasam.",
                "Coriander, Cumin, Tellicherry black pepper, Red chillies, Toor dal, Chana dal, Salem turmeric, Asafoetida.",
                70, true
            );

            Product p4 = new Product(
                "prod-4",
                "Traditional Guntur Idli Milagai Podi (Gunpowder with Sesame Oil Roast)",
                "podis",
                "Rice Mix Podis",
                "Gunpowder / Idli Podi",
                "Single Item",
                Arrays.asList(
                    new WeightOption("100g", 60, 80, 28),
                    new WeightOption("250g", 140, 180, 65),
                    new WeightOption("500g", 265, 340, 125),
                    new WeightOption("1kg", 499, 640, 235)
                ),
                5.0, 310, "All-Time Favorite", "\uD83E\uDD63",
                "Coarsely ground crunchy idli podi roasted in pure gingelly oil with white sesame and roasted dals. Mix with hot ghee or cold-pressed sesame oil for idlis and dosas.",
                "Roasted urad dal, Chana dal, Guntur chillies, White sesame seeds, Curry leaves, Asafoetida, Rock salt.",
                95, true
            );

            Product p5 = new Product(
                "prod-5",
                "Salem Golden Turmeric Powder (Curcumin 4.5%+)",
                "pure-spices",
                "Pure Spices & Roots",
                "Turmeric & Chilli Powders",
                "Single Item",
                Arrays.asList(
                    new WeightOption("100g", 45, 60, 20),
                    new WeightOption("250g", 99, 135, 45),
                    new WeightOption("500g", 185, 250, 85),
                    new WeightOption("1kg", 349, 460, 160)
                ),
                4.8, 96, "Pure & Lab Tested", "\u2728",
                "100% pure single-origin Salem turmeric fingers stone-ground without fillers or lead chromate. High natural curcumin content with therapeutic golden aroma.",
                "Single-origin Salem turmeric rhizomes, sun-dried and stone-ground. Zero chemicals.",
                110, false
            );

            Product p6 = new Product(
                "prod-6",
                "Village Style Spicy Raw Mango Thokku (\u0bae\u0bbe\u0b99\u0bcd\u0b95\u0bbe\u0baf\u0bcd \u0ba4\u0bca\u0b95\u0bcd\u0b95\u0bc1)",
                "pickles",
                "Homemade Pickles & Thokku",
                "Traditional Thokku",
                "Single Item",
                Arrays.asList(
                    new WeightOption("200g", 125, 160, 55),
                    new WeightOption("400g", 230, 299, 105),
                    new WeightOption("1kg", 520, 670, 240)
                ),
                4.9, 178, "Grandma Recipe", "\uD83E\uDED9",
                "Freshly grated sour raw mangoes slow-cooked with wood-pressed sesame oil, mustard seed tadka, and fiery red chillies. Ideal companion for curd rice, parathas and dosas.",
                "Grated green mangoes, Wood-pressed gingelly oil, Red chilli powder, Mustard seeds, Fenugreek powder, Asafoetida, Sea salt.",
                40, true
            );

            Product p7 = new Product(
                "prod-7",
                "South Indian Kitchen Starter Kit (5-in-1 Essential Combo)",
                "combos",
                "Kitchen Combos & Boxes",
                "Kitchen Starter Kits",
                "5-in-1 Combo Box",
                Arrays.asList(
                    new WeightOption("Regular (250g x 5)", 699, 950, 320),
                    new WeightOption("Family Pack (500g x 5)", 1299, 1750, 610)
                ),
                5.0, 215, "Value Pack", "\uD83C\uDF81",
                "The quintessential South Indian spice chest: Sambar Powder (250g), Rasam Powder (250g), Idli Milagai Podi (250g), Chettinad Curry Masala (250g), and Pure Salem Turmeric (250g) packed in an eco-friendly gift box.",
                "Authentic 5-pack spice curation packed in airtight moisture-lock pouches inside a keepsake kitchen box.",
                35, true
            );

            Product p8 = new Product(
                "prod-8",
                "Dindigul Thalappakatti Style Seeraga Samba Biryani Masala",
                "masalas",
                "Traditional Masalas",
                "Biryani & Meat Spices",
                "Single Item",
                Arrays.asList(
                    new WeightOption("100g", 99, 130, 44),
                    new WeightOption("250g", 220, 280, 100),
                    new WeightOption("500g", 410, 520, 190)
                ),
                4.9, 134, "Special Secret Blend", "\uD83C\uDF5B",
                "Special artisan blend crafted specifically for Seeraga Samba rice biryani. Infused with green cardamom, mace, shahi jeera, and roasted whole spices for unforgettable aroma.",
                "Green cardamom, Mace (javitri), Cloves, Cinnamon bark, Shahi jeera, Nutmeg, Star anise, Bay leaf, Fennel, Peppercorn.",
                55, true
            );

            Product p9 = new Product(
                "prod-9",
                "Roasted Paruppu Podi & Garlic Karuveppilai Podi Duo",
                "podis",
                "Rice Mix Podis",
                "Rice Mix Podis",
                "Set of 2 Jars",
                Arrays.asList(
                    new WeightOption("2 x 200g", 249, 320, 110),
                    new WeightOption("2 x 400g", 460, 590, 210)
                ),
                4.8, 89, "Healthy & Digestive", "\uD83C\uDF3F",
                "Nutrient-rich traditional rice mix powders. Just spoon onto hot steamed rice with a dollop of melted pure cow ghee for a comforting, nostalgic meal.",
                "Roasted toor dal, Roasted chana dal, Fresh organic curry leaves, Crushed country garlic, Red chillies, Cumin, Hing, Rock salt.",
                45, false
            );

            Product p10 = new Product(
                "prod-10",
                "Master Kitchen Heritage Box (10-Item Grand Spice Collection)",
                "combos",
                "Kitchen Combos & Boxes",
                "Grand Festive Spice Boxes",
                "10-Piece Luxury Set",
                Arrays.asList(
                    new WeightOption("Luxury Edition", 2499, 3499, 1150)
                ),
                5.0, 76, "Grand Gift Set", "\uD83D\uDC51",
                "Complete kitchen culinary treasure: 4 Signature Masalas, 3 Rice Mix Podis, 2 Traditional Thokkus, and 1 jar of Pure Salem Turmeric. Packaged in a traditional brass-accented gift box.",
                "10 assorted fresh spices, masalas and podis in reusable glass storage jars.",
                20, true
            );

            productRepository.saveAll(Arrays.asList(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10));
            System.out.println(">>> [KidsandCloud] Seeded 10 authentic products into MongoDB.");
        }
    }

    private void seedUsers() {
        if (userRepository.count() == 0) {
            User u1 = new User("Kavitha Ramachandran", "kavitha.r@example.com", "+91 98401 23456");
            u1.setId("usr-1");
            u1.setAuthProvider("GOOGLE");
            u1.setEmailVerified(true);
            u1.setPhoneVerified(true);
            u1.setAddresses(List.of(new SavedAddress("addr-1", "Home", "Kavitha Ramachandran", "+91 98401 23456", "Plot 42, Anna Nagar West", "Chennai", "Tamil Nadu", "600040", true)));
            u1.setCreatedAt(LocalDateTime.now().minusDays(45));

            User u2 = new User("Pooja Sundaram", "pooja.sundar@example.com", "+91 94432 78901");
            u2.setId("usr-2");
            u2.setAuthProvider("EMAIL");
            u2.setEmailVerified(true);
            u2.setPhoneVerified(false);
            u2.setAddresses(List.of(new SavedAddress("addr-2", "Home", "Pooja Sundaram", "+91 94432 78901", "18, Cross Cut Road, Gandhipuram", "Coimbatore", "Tamil Nadu", "641012", true)));
            u2.setCreatedAt(LocalDateTime.now().minusDays(30));

            User u3 = new User("Divya Narayanan", "divya.n@example.com", "+91 97890 54321");
            u3.setId("usr-3");
            u3.setAuthProvider("MOBILE_OTP");
            u3.setEmailVerified(false);
            u3.setPhoneVerified(true);
            u3.setAddresses(List.of(new SavedAddress("addr-3", "Apartment", "Divya Narayanan", "+91 97890 54321", "54, 4th Block, Koramangala", "Bengaluru", "Karnataka", "560034", true)));
            u3.setCreatedAt(LocalDateTime.now().minusDays(20));

            User u4 = new User("Ananya Balasubramanian", "ananya.bala@example.com", "+91 98840 98765");
            u4.setId("usr-4");
            u4.setAuthProvider("GOOGLE");
            u4.setEmailVerified(true);
            u4.setPhoneVerified(true);
            u4.setAddresses(List.of(new SavedAddress("addr-4", "Home", "Ananya Balasubramanian", "+91 98840 98765", "27, West Masi Street", "Madurai", "Tamil Nadu", "625001", true)));
            u4.setCreatedAt(LocalDateTime.now().minusDays(15));

            User u5 = new User("Karthik Subramanian", "karthik.subramanian@gmail.com", "+91 98765 43210");
            u5.setId("usr-5");
            u5.setAuthProvider("GOOGLE");
            u5.setEmailVerified(true);
            u5.setPhoneVerified(false);
            u5.setAddresses(List.of(new SavedAddress("addr-5", "Office", "Karthik Subramanian", "+91 98765 43210", "10, Race Course Road", "Coimbatore", "Tamil Nadu", "641018", true)));
            u5.setCreatedAt(LocalDateTime.now().minusDays(5));

            User u6 = new User("Meena Natarajan", "meena.natarajan@yahoo.com", "+91 91234 56789");
            u6.setId("usr-6");
            u6.setAuthProvider("EMAIL");
            u6.setEmailVerified(true);
            u6.setPhoneVerified(false);
            u6.setAddresses(List.of(new SavedAddress("addr-6", "Home", "Meena Natarajan", "+91 91234 56789", "88, RS Puram", "Coimbatore", "Tamil Nadu", "641002", true)));
            u6.setCreatedAt(LocalDateTime.now().minusDays(2));

            userRepository.saveAll(List.of(u1, u2, u3, u4, u5, u6));
            System.out.println(">>> [KidsandCloud] Seeded registered customers into MongoDB.");
        }
    }

    private void seedOrders() {
        if (orderRepository.count() == 0) {
            Customer c1 = new Customer("Kavitha Ramachandran", "+91 98401 23456", "kavitha.r@example.com", "Plot 42, Anna Nagar West", "Chennai", "Tamil Nadu", "600040");
            Order o1 = new Order("PT-2026-1001", LocalDate.now().minusDays(12).toString(), c1,
                List.of(new OrderItem("South Indian Kitchen Starter Kit (5-in-1 Essential Combo)", "Family Pack (500g x 5)", 1, 1299)),
                1299, 0, 0, 0, 1299, "UPI", "PAID", "Delivered", LocalDateTime.now().minusDays(12).toString());

            Order o2 = new Order("PT-2026-1002", LocalDate.now().minusDays(2).toString(), c1,
                List.of(new OrderItem("Grandma's Authentic Sambar Powder", "500g", 2, 285), new OrderItem("Village Style Spicy Raw Mango Thokku", "400g", 1, 230)),
                800, 0, 0, 0, 800, "Prepaid", "PAID", "Delivered", LocalDateTime.now().minusDays(2).toString());

            Customer c2 = new Customer("Pooja Sundaram", "+91 94432 78901", "pooja.sundar@example.com", "18, Cross Cut Road, Gandhipuram", "Coimbatore", "Tamil Nadu", "641012");
            Order o3 = new Order("PT-2026-1003", LocalDate.now().minusDays(6).toString(), c2,
                List.of(new OrderItem("Chettinad Pepper Chicken & Mutton Curry Masala", "500g", 2, 370), new OrderItem("Roasted Paruppu Podi & Garlic Karuveppilai Podi Duo", "2 x 200g", 1, 249)),
                989, 0, 0, 40, 1029, "COD", "PAID", "Shipped", LocalDateTime.now().minusDays(6).toString());

            Customer c3 = new Customer("Divya Narayanan", "+91 97890 54321", "divya.n@example.com", "54, 4th Block, Koramangala", "Bengaluru", "Karnataka", "560034");
            Order o4 = new Order("PT-2026-1004", LocalDate.now().minusDays(4).toString(), c3,
                List.of(new OrderItem("Master Kitchen Heritage Box (10-Item Grand Spice Collection)", "Luxury Edition", 1, 2499)),
                2499, 0, 0, 50, 2549, "Prepaid", "PAID", "Processing", LocalDateTime.now().minusDays(4).toString());

            Customer c4 = new Customer("Ananya Balasubramanian", "+91 98840 98765", "ananya.bala@example.com", "27, West Masi Street", "Madurai", "Tamil Nadu", "625001");
            Order o5 = new Order("PT-2026-1005", LocalDate.now().minusDays(1).toString(), c4,
                List.of(new OrderItem("Dindigul Thalappakatti Style Seeraga Samba Biryani Masala", "500g", 2, 410)),
                820, 0, 0, 0, 820, "UPI", "PAID", "Processing", LocalDateTime.now().minusDays(1).toString());

            // Guest buyer who purchased without creating an account
            Customer cGuest = new Customer("Rajesh Kannan", "+91 97900 11223", "rajesh.kannan.guest@gmail.com", "12, Fairlands Main Road", "Salem", "Tamil Nadu", "636016");
            Order o6 = new Order("PT-2026-1006", LocalDate.now().toString(), cGuest,
                List.of(new OrderItem("Grandma's Authentic Sambar Powder", "1kg", 1, 540)),
                540, 0, 0, 40, 580, "Prepaid", "PAID", "Pending", LocalDateTime.now().toString());

            orderRepository.saveAll(List.of(o1, o2, o3, o4, o5, o6));
            System.out.println(">>> [KidsandCloud] Seeded sample orders into MongoDB.");
        }
    }

    private void seedCategories() {
        if (categoryRepository.count() == 0) {
            List<Category> categories = Arrays.asList(
                new Category("cat-1", "Newborn Essentials", "newborn-essentials", "👶", "Authentic stone-ground Sambar, Rasam, Chettinad and Biryani masalas blended with heirloom recipes."),
                new Category("cat-2", "Baby Girl (0-24M)", "baby-girl", "👗", "100% pure Salem turmeric, Guntur red chilli, Tellicherry pepper and aromatic whole spices."),
                new Category("cat-3", "Baby Boy (0-24M)", "baby-boy", "👕", "Crunchy Idli Milagai Podi, Paruppu Podi, Garlic Podi and herbal Karuveppilai Podi."),
                new Category("cat-4", "Mother Maternity & Feeding", "mother-maternity-feeding", "🤰", "Grandma-recipe sour raw mango thokku, garlic pickle, and sun-ripened farm delicacies."),
                new Category("cat-5", "Mom & Baby Matching", "mom-baby-matching", "✨", "Curated 5-in-1 kitchen starter kits, master chef boxes, and festive culinary gift hampers.")
            );
            categoryRepository.saveAll(categories);
            System.out.println(">>> [KidsandCloud] Seeded categories into MongoDB.");
        }
    }

    private void seedSubcategories() {
        if (subcategoryRepository.count() == 0) {
            List<Subcategory> subs = Arrays.asList(
                new Subcategory("sub-1", "Sambar & Rasam Powders", "Traditional Masalas", "sambar-rasam-powders", "🍲", "Active", 6, "Everyday traditional South Indian sambar and soothing digestive rasam powders."),
                new Subcategory("sub-2", "Chettinad Masalas", "Traditional Masalas", "chettinad-masalas", "🍗", "Active", 5, "Spicy, aromatic Karaikudi style pepper chicken, mutton, and vegetable gravy blends."),
                new Subcategory("sub-3", "Biryani & Meat Spices", "Traditional Masalas", "biryani-meat-spices", "🍛", "Active", 4, "Aromatic Seeraga Samba and Basmati rice biryani masala blends."),
                new Subcategory("sub-4", "Gunpowder / Idli Podi", "Rice Mix Podis", "gunpowder-idli-podi", "🥣", "Active", 4, "Coarse roasted lentil gunpowders to pair with hot ghee, sesame oil, idlis and dosas."),
                new Subcategory("sub-5", "Rice Mix Podis", "Rice Mix Podis", "rice-mix-podis", "🌿", "Active", 5, "Comforting Paruppu podi, Garlic Karuveppilai podi, and Poondu podi for hot steamed rice."),
                new Subcategory("sub-6", "Turmeric & Chilli Powders", "Pure Spices & Roots", "turmeric-chilli-powders", "🌶️", "Active", 6, "Single-origin Salem turmeric fingers and Guntur stemless red chilli powder."),
                new Subcategory("sub-7", "Traditional Thokku", "Homemade Pickles & Thokku", "traditional-thokku", "🫙", "Active", 4, "Slow-cooked grated raw mango thokku, tomato thokku and lemon pickles preserved in sesame oil."),
                new Subcategory("sub-8", "Kitchen Starter Kits", "Kitchen Combos & Boxes", "kitchen-starter-kits", "🎁", "Active", 5, "Essential South Indian spices and masalas boxed together for new homes and kitchen upgrades.")
            );
            subcategoryRepository.saveAll(subs);
            System.out.println(">>> [KidsandCloud] Seeded subcategories into MongoDB.");
        }
    }

    private void seedShippingZones() {
        if (shippingZoneRepository.count() == 0) {
            List<ShippingZone> zones = Arrays.asList(
                new ShippingZone("zone-1", "Tamil Nadu", "Tamil Nadu", 40, "₹40", "Active", "1 - 2 Days"),
                new ShippingZone("zone-2", "Puducherry", "Puducherry", 40, "₹40", "Active", "1 - 2 Days"),
                new ShippingZone("zone-3", "Karnataka", "Karnataka", 50, "₹50", "Active", "2 - 3 Days"),
                new ShippingZone("zone-4", "Kerala", "Kerala", 50, "₹50", "Active", "2 - 3 Days"),
                new ShippingZone("zone-5", "Andhra Pradesh", "Andhra Pradesh", 50, "₹50", "Active", "2 - 4 Days"),
                new ShippingZone("zone-6", "Telangana", "Telangana", 50, "₹50", "Active", "2 - 4 Days"),
                new ShippingZone("zone-7", "Maharashtra", "Maharashtra", 70, "₹70", "Active", "3 - 5 Days"),
                new ShippingZone("zone-8", "Delhi", "Delhi", 70, "₹70", "Active", "4 - 6 Days"),
                new ShippingZone("zone-9", "Special Remote & Hill Regions", "Special Remote & Hill Regions", 120, "₹120", "Active", "5 - 8 Days")
            );
            shippingZoneRepository.saveAll(zones);
            System.out.println(">>> [KidsandCloud] Seeded shipping zones into MongoDB.");
        }
    }

    private void seedCoupons() {
        if (couponRepository.count() == 0) {
            List<Coupon> coupons = Arrays.asList(
                new Coupon("coup-1", "KIDSANDCLOUD10", "percentage", 10, 399, "10% OFF on all baby & mother clothing orders above ₹399", "Active"),
                new Coupon("coup-2", "MOM20", "percentage", 20, 999, "20% OFF festive kitchen order discount over ₹999", "Active"),
                new Coupon("coup-3", "FREESHIP", "free_shipping", 0, 499, "Free standard delivery across India on orders over ₹499", "Active"),
                new Coupon("coup-4", "BABY50", "flat", 50, 599, "Flat ₹50 instant discount on baby essentials over ₹599", "Active")
            );
            couponRepository.saveAll(coupons);
            System.out.println(">>> [KidsandCloud] Seeded promo coupons into MongoDB.");
        }
    }

    private void seedBlogs() {
        if (blogRepository.count() == 0) {
            List<Blog> blogs = Arrays.asList(
                new Blog(
                    "blog-1",
                    "How to Choose the Purest Organic Cotton for Newborn Skin",
                    "KidsandCloud Master Chef",
                    "Cooking Secrets",
                    "Oct 05, 2026",
                    "🥘",
                    1240,
                    "Published",
                    "Discover the precision roasting temperature, iron kadai technique, and aromatic curry leaf tempering secrets that make homestyle sambar irresistible.",
                    "Authentic South Indian sambar powder demands patience. Roasting coriander, cumin, and lentils separately on an iron skillet at low heat unlocks the natural volatile oils without bitter burning. Combined with hand-pounded Salem turmeric, every ladle fills the entire home with unforgettable aroma."
                ),
                new Blog(
                    "blog-2",
                    "5 Styling & Comfort Tips for Nursing Mothers: The Power of Concealed Zips",
                    "KidsandCloud Maternity Stylist",
                    "Maternity Care",
                    "Sep 28, 2026",
                    "✨",
                    1480,
                    "Published",
                    "Thoughtfully placed concealed zips turn everyday cotton kurtis and gowns into effortless, discreet nursing wear without compromising fit or silhouette.",
                    "New mothers shouldn't have to trade style or breathable fabrics for feeding convenience. At KidsandCloud, our dual-side invisible zippers are lined with soft organic cotton tape so there is zero skin irritation for you or your baby during every feed."
                ),
                new Blog(
                    "blog-3",
                    "The Ultimate Hospital Homecoming Bag Checklist for Mom & Baby",
                    "Ananya S. & Dr. Meera",
                    "Newborn Essentials",
                    "Sep 15, 2026",
                    "👶",
                    1120,
                    "Published",
                    "From pre-washed organic muslin jablas and swaddles to front-open maternity gowns, pack only breathable essentials for your hospital stay.",
                    "Packing your hospital bag early brings calm to delivery day. Focus on 3–4 soft organic cotton newborn sets, gentle bamboo swaddles, button-down nursing gowns, and comfortable postpartum cotton wear designed for maximum airflow and easy movement."
                )
            );
            blogRepository.saveAll(blogs);
            System.out.println(">>> [KidsandCloud] Seeded maternity & baby care blogs into MongoDB.");
        }
    }

    private void seedReviews() {
        if (reviewRepository.count() == 0) {
            List<Review> reviews = Arrays.asList(
                new Review(
                    "rev-201",
                    "prod-2",
                    "Concealed Zip Feeding Gown - Floral Pastel",
                    "Kavitha Ramachandran",
                    "kavitha.r@example.com",
                    5,
                    "2026-10-14",
                    "So breathable and discreet for hospital & home wear",
                    "So breathable and discreet for hospital & home wear",
                    "The pure cotton fabric feels feather-light even in humid weather, and the concealed zips are super smooth and invisible. Ordered two more colors for my postpartum recovery!",
                    "The pure cotton fabric feels feather-light even in humid weather, and the concealed zips are super smooth and invisible. Ordered two more colors for my postpartum recovery!",
                    "M",
                    true,
                    24,
                    "2026-10-14T10:30:00Z",
                    false
                ),
                new Review(
                    "rev-202",
                    "prod-2",
                    "Concealed Zip Feeding Gown - Floral Pastel",
                    "Dr. Soundarrajan",
                    "soundarrajan@example.com",
                    5,
                    "2026-10-11",
                    "Gentle stitching and true-to-size comfortable fit",
                    "Gentle stitching and true-to-size comfortable fit",
                    "Gifted this feeding gown to my daughter-in-law and she loved the soft seams and generous flare. Washes cleanly without shrinking or losing color.",
                    "Gifted this feeding gown to my daughter-in-law and she loved the soft seams and generous flare. Washes cleanly without shrinking or losing color.",
                    "L",
                    true,
                    19,
                    "2026-10-11T16:45:00Z",
                    false
                ),
                new Review(
                    "rev-101",
                    "prod-1",
                    "Organic Muslin Newborn Gift Set (5 Pieces)",
                    "Meenakshi Sundaram",
                    "meenakshi.s@example.com",
                    5,
                    "2026-10-16",
                    "Ultra-soft muslin, perfect for newborn sensitive skin",
                    "Ultra-soft muslin, perfect for newborn sensitive skin",
                    "Pre-washed feel right out of the box with zero harsh labels or scratchy embroidery. Ideal weight for warm Indian afternoons and AC rooms alike.",
                    "Pre-washed feel right out of the box with zero harsh labels or scratchy embroidery. Ideal weight for warm Indian afternoons and AC rooms alike.",
                    "0-3M",
                    true,
                    32,
                    "2026-10-16T08:15:00Z",
                    false
                )
            );
            reviewRepository.saveAll(reviews);
            System.out.println(">>> [KidsandCloud] Seeded initial customer reviews into MongoDB.");
        }
    }

    private void seedAnnouncement() {
        if (announcementRepository.count() == 0) {
            Announcement a = new Announcement(
                "current",
                true,
                "🎉 Welcome Offer: Use code KIDSANDCLOUD10 for 10% OFF! Free shipping across India on orders above ₹599!",
                false,
                "theme-blush",
                LocalDateTime.now().toString()
            );
            announcementRepository.save(a);
            System.out.println(">>> [KidsandCloud] Seeded announcement into MongoDB.");
        }
    }
}
