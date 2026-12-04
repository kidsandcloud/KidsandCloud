import java.io.*;
import java.awt.image.*;
import javax.imageio.*;
import javax.imageio.stream.*;

public class OptProds {
    public static void main(String[] args) throws Exception {
        optDir(new File("../assets/images/products"));
        optDir(new File("../frontend/assets/images/products"));
    }

    static void optDir(File dir) throws Exception {
        if (!dir.exists()) return;
        for (File f : dir.listFiles()) {
            if (f.getName().endsWith(".jpg") && f.length() > 100000) {
                BufferedImage img = ImageIO.read(f);
                if (img == null) continue;
                int w = img.getWidth();
                int h = img.getHeight();
                if (w > 800) {
                    h = (int)((double)h * 800 / w);
                    w = 800;
                    BufferedImage res = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
                    java.awt.Graphics2D g = res.createGraphics();
                    g.setRenderingHint(java.awt.RenderingHints.KEY_INTERPOLATION, java.awt.RenderingHints.VALUE_INTERPOLATION_BILINEAR);
                    g.drawImage(img, 0, 0, w, h, null);
                    g.dispose();
                    img = res;
                } else if (img.getType() != BufferedImage.TYPE_INT_RGB) {
                    BufferedImage rgb = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
                    java.awt.Graphics2D g = rgb.createGraphics();
                    g.drawImage(img, 0, 0, null);
                    g.dispose();
                    img = rgb;
                }

                ByteArrayOutputStream baos = new ByteArrayOutputStream();
                ImageWriter writer = ImageIO.getImageWritersByFormatName("jpg").next();
                ImageWriteParam param = writer.getDefaultWriteParam();
                param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
                param.setCompressionQuality(0.80f);
                try (ImageOutputStream ios = ImageIO.createImageOutputStream(baos)) {
                    writer.setOutput(ios);
                    writer.write(null, new IIOImage(img, null, null), param);
                }
                writer.dispose();

                byte[] b = baos.toByteArray();
                try (FileOutputStream fos = new FileOutputStream(f)) {
                    fos.write(b);
                }
                System.out.println("Optimized " + f.getName() + " to " + (b.length / 1024) + " KB");
            }
        }
    }
}
