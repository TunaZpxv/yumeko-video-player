fn main() {
    #[cfg(target_os = "macos")]
    {
        println!("cargo:rerun-if-changed=src/compositor/macos_layer.m");
        cc::Build::new()
            .file("src/compositor/macos_layer.m")
            .flag("-fobjc-arc")
            .compile("yumeko_macos_layer");
        println!("cargo:rustc-link-lib=framework=Cocoa");
        println!("cargo:rustc-link-lib=framework=QuartzCore");
        println!("cargo:rustc-link-lib=framework=OpenGL");
        println!("cargo:rustc-link-lib=framework=WebKit");
        println!("cargo:rustc-link-lib=framework=IOKit");
    }

    tauri_build::build();
}
