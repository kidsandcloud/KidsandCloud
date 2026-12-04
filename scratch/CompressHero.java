import java.io.*;
import java.awt.image.*;
import javax.imageio.*;
import javax.imageio.stream.*;

public class CompressHero {
    public static void main(String[] args) throws Exception {
        compress(new File("../assets/images/hero/hero-banner-desktop.jpg"), 0.82f, 1920);
        compress(new File("../assets/images/hero/hero-banner-mobile.jpg"), 0.82f, 1080);
        compress(new File("../frontend/assets/images/hero/hero-banner-desktop.jpg"), 0.82f, 1920);
        compress(new File("../frontend/assets/images/hero/hero-banner-mobile.jpg"), 0.82f, 1080);
    }

    static void compress(File f, float quality, int maxW) throws Exception {
        if (!f.exists()) return;
        long oldLen = f.length();
        BufferedImage src = ImageIO.read(f);
        if (src == null) return;
        int w = src.getWidth();
        int h = src.getHeight();
        if (w > maxW) {
            h = (int)((double)h * maxW / w);
            w = maxW;
            BufferedImage resized = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
            java.awt.Graphics2D g = resized.createGraphics();
            g.setRenderingHint(java.awt.RenderingHints.KEY_INTERPOLATION, java.awt.RenderingHints.VALUE_INTERPOLATION_BILINEAR);
            g.drawImage(src, 0, 0, w, h, null);
            g.dispose();
            src = resized;
        } else if (src.getType() != BufferedImage.TYPE_INT_RGB) {
            BufferedImage rgb = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
            java.awt.Graphics2D g = rgb.createGraphics();
            g.drawImage(src, 0, 0, null);
            g.dispose();
            src = rgb;
        }

        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        ImageWriter writer = ImageIO.getImageWritersByFormatName("jpg").next();
        ImageWriteParam param = writer.getDefaultWriteParam();
        param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
        param.setCompressionQuality(quality);
        try (ImageOutputStream ios = ImageIO.createImageOutputStream(baos)) {
            writer.setOutput(ios);
            writer.write(null, new IIOImage(src, null, null), param);
        }
        writer.dispose();

        byte[] bytes = baos.toByteArray();
        try (FileOutputStream fos = new FileOutputStream(f)) {
            fos.write(bytes);
        }
        System.out.println(f.getAbsolutePath() + ": " + (oldLen / 1024) + " KB -> " + (bytes.length / 1024) + " KB");
    }
}
