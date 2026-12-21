const R = 6371000;
const rad = d => d * Math.PI / 180;

export function distance(lat1, lon1, lat2, lon2) {
  const dLa = rad(lat2 - lat1), dLo = rad(lon2 - lon1);
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function tolerance(radius, acc) {
  return radius + Math.min(Math.max(acc ?? 15, 0), 15);
}

export function routeLength(points) {
  let sum = 0;
  for (let i = 1; i < points.length; i++) {
    sum += distance(points[i - 1].lat, points[i - 1].lon, points[i].lat, points[i].lon);
  }
  return sum;
}

export function fmtDist(m) {
  if (m == null || isNaN(m)) return "–";
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(2).replace(".", ",")} km`;
}

export function bearing(lat1, lon1, lat2, lon2) {
  const y = Math.sin(rad(lon2 - lon1)) * Math.cos(rad(lat2));
  const x = Math.cos(rad(lat1)) * Math.sin(rad(lat2)) - Math.sin(rad(lat1)) * Math.cos(rad(lat2)) * Math.cos(rad(lon2 - lon1));
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}
