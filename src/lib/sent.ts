/** The name of the news that a message or a request for a call has left the page and reached Zuhayr. */
export const SENT = "zuhayr:sent";

/** Says so to whatever on the page wants to know, which is the small Zuhayr in the corner. */
export const tellSent = () => dispatchEvent(new Event(SENT));
