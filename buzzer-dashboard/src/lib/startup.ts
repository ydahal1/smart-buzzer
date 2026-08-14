export function isFatalStartupError(err: NodeJS.ErrnoException): boolean {
  return !!err && (err.code === "EADDRINUSE" || err.code === "EACCES");
}

export function shouldRetrySerialError(
  err: NodeJS.ErrnoException,
  hasConnectedBefore: boolean,
): boolean {
  if (!err) return false;

  if (err.code === "ENOENT" || err.code === "ENXIO") {
    return false;
  }

  return hasConnectedBefore || err.code === "ECONNRESET" || err.code === "EPIPE";
}
