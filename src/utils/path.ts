export function formatPath(path: string): string {
    // Truncate path if too long? For now just return it.
    return path;
}

export function getFileName(path: string): string {
    // Handle Windows and Unix separators
    const win = path.split('\\').pop();
    const unix = path.split('/').pop();
    // Return the shorter one if both split? No, just detect separator.
    if (path.includes('\\')) return win || path;
    return unix || path;
}

