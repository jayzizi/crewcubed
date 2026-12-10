// The address of a coworker's picture as the hub saves it: the organization's bucket, or a base image
// the app serves itself under /coworker-images/, read from the server the phone talks to. Anything
// else is not a picture the app can fetch.
export function pictureAddress(url: string | null | undefined, apiUrl: string): string | null {
    const value = url?.trim()
    if (!value) return null
    if (/^https?:\/\//i.test(value)) return value
    if (value.startsWith('/coworker-images/')) return `${apiUrl.replace(/\/+$/, '')}${value}`
    return null
}
