# ZipLift 📦

![Version](https://img.shields.io/badge/version-0.1.0-blue.svg?style=for-the-badge)
![Tauri](https://img.shields.io/badge/Tauri-2.0-orange?style=for-the-badge&logo=tauri)
![React](https://img.shields.io/badge/React-19-blue?style=for-the-badge&logo=react)
![Rust](https://img.shields.io/badge/Rust-Stable-black?style=for-the-badge&logo=rust)
![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)

**ZipLift** is a modern, beautiful, and cross-platform archive manager built for the next generation of desktop apps. Designed with a soft, "Pink-ish" UI and powered by the performance of Rust, it lifts the burden of file compression.

---

## ✨ Features

*   **Modern Soft UI**: A beautiful, clean interface with a custom pink-themed design system, fully responsive and accessible.
*   **Cross-Platform**: Native performance on **Windows** and **macOS**.
*   **Multi-Format Support**: 
    *   **Create**: `.zip`, `.7z`, `.rar`
    *   **Extract**: `.zip`, `.7z`, `.rar`
    *   *Note: 7-Zip and WinRAR/RAR command-line tools are required for advanced formats.*
*   **Archive Explorer**: Browse inside archives without extracting them first.
*   **Smart Staging**: Add files and folders to a staging area before committing changes to an archive.
*   **Append & Edit**: Easily add new files to existing archives or save copies.
*   **Dependency Management**: Intelligent detection of missing external tools with a helpful installation guide.
*   **Dark Mode**: Fully supported dark theme for late-night productivity.

## 🚀 Tech Stack

*   **Core**: [Tauri v2](https://tauri.app/) (Rust)
*   **Frontend**: React 19 + TypeScript
*   **Styling**: Tailwind CSS
*   **Components**: Shadcn/UI (Radix UI) + Lucide Icons
*   **State Management**: React Hooks

## 🛠️ Installation

### Prerequisites

Ensure you have the following installed:
*   **Node.js** (v20+)
*   **Rust** (latest stable)
*   **Build Tools**:
    *   *Windows*: Visual Studio C++ Build Tools
    *   *macOS*: Xcode Command Line Tools

### Development Setup

1.  **Clone the repository**
    ```bash
    git clone https://github.com/yourusername/ziplift.git
    cd ziplift
    ```

2.  **Install dependencies**
    ```bash
    npm install
    ```

3.  **Run in development mode**
    ```bash
    npm run tauri dev
    ```

### Building for Production

To create a native installer (`.msi`, `.dmg`, or `.app`):

```bash
npm run tauri build
```

The artifacts will be located in `src-tauri/target/release/bundle/`.

## 📦 External Tools

ZipLift leverages powerful command-line tools for extended format support.

| Platform | 7-Zip (.7z) | RAR (.rar) |
| :--- | :--- | :--- |
| **Windows** | [Download 7-Zip](https://www.7-zip.org/) | [Download WinRAR](https://www.rarlab.com/download.htm) |
| **macOS** | `brew install sevenzip` | `brew install rar` |

*ZipLift includes a built-in guide to help you install these if they are missing.*

## 📸 Screenshots

*(Add your screenshots here)*

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1.  Fork the project.
2.  Create your feature branch (`git checkout -b feature/AmazingFeature`).
3.  Commit your changes (`git commit -m 'Add some AmazingFeature'`).
4.  Push to the branch (`git push origin feature/AmazingFeature`).
5.  Open a Pull Request.

## 📄 License

Distributed under the MIT License. See `LICENSE` for more information.

---

<p align="center">
  Built with ❤️ using <a href="https://tauri.app/">Tauri</a>
</p>