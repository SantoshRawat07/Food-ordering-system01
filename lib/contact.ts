export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;
export const mapsHref = (c: { mapUrl: string; address: string }) =>
  c.mapUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.address)}`;
