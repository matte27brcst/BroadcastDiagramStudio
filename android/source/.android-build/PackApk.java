import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.util.zip.CRC32;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

/**
 * Packs the final APK: all entries from the aapt2-linked base, plus classes.dex
 * and the assets tree with forward-slash names.
 *
 * aapt2 -A on Windows stores asset names with backslashes ("assets/vendor\app.js"),
 * which the Android WebView cannot resolve from "file:///android_asset/...".
 * The existing entries keep their original compression method so resources.arsc
 * stays uncompressed (required by Android < 11).
 */
public class PackApk {

    public static void main(String[] args) throws Exception {
        if (args.length < 4) {
            System.err.println("usage: PackApk <base.apk> <classes.dex> <assetsDir> <out.apk>");
            System.exit(1);
        }
        File base = new File(args[0]);
        File dex = new File(args[1]);
        File assetsDir = new File(args[2]);
        File out = new File(args[3]);

        if (!base.isFile()) throw new IllegalStateException("manca " + base);
        if (!dex.isFile()) throw new IllegalStateException("manca " + dex);

        try (ZipOutputStream zos = new ZipOutputStream(
                new BufferedOutputStream(new FileOutputStream(out), 1 << 16))) {

            try (ZipInputStream zis = new ZipInputStream(new FileInputStream(base))) {
                ZipEntry e;
                while ((e = zis.getNextEntry()) != null) {
                    String name = e.getName().replace('\\', '/');
                    byte[] data = readAll(zis);
                    putEntry(zos, name, data, e.getMethod() == ZipEntry.STORED);
                }
            }

            putEntry(zos, "classes.dex", readFile(dex), false);
            addTree(zos, assetsDir, "assets");
        }

        System.out.println("APK impacchettato: " + out.getAbsolutePath()
                + " (" + out.length() + " byte)");
    }

    private static void addTree(ZipOutputStream zos, File dir, String prefix) throws Exception {
        File[] children = dir.listFiles();
        if (children == null) throw new IllegalStateException("cartella non leggibile: " + dir);
        java.util.Arrays.sort(children);
        for (File f : children) {
            if (f.isDirectory()) {
                addTree(zos, f, prefix + "/" + f.getName());
            } else {
                putEntry(zos, prefix + "/" + f.getName(), readFile(f), false);
            }
        }
    }

    private static void putEntry(ZipOutputStream zos, String name, byte[] data, boolean stored)
            throws Exception {
        ZipEntry e = new ZipEntry(name);
        if (stored) {
            CRC32 crc = new CRC32();
            crc.update(data);
            e.setMethod(ZipEntry.STORED);
            e.setSize(data.length);
            e.setCompressedSize(data.length);
            e.setCrc(crc.getValue());
        } else {
            e.setMethod(ZipEntry.DEFLATED);
        }
        zos.putNextEntry(e);
        zos.write(data);
        zos.closeEntry();
    }

    private static byte[] readFile(File f) throws Exception {
        try (FileInputStream in = new FileInputStream(f)) {
            return readAll(in);
        }
    }

    private static byte[] readAll(java.io.InputStream in) throws Exception {
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        byte[] buf = new byte[1 << 16];
        int n;
        while ((n = in.read(buf)) > 0) bos.write(buf, 0, n);
        return bos.toByteArray();
    }
}
