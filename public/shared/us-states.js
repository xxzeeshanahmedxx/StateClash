// 50 US states: [abbr, name, x%, y%] on a 0-100 stylized map.
export const RAW_STATES = [
  ["AK", "Alaska", 4, 8], ["HI", "Hawaii", 17, 87],
  ["WA", "Washington", 8, 12], ["OR", "Oregon", 7, 23], ["CA", "California", 6, 40],
  ["NV", "Nevada", 12, 34], ["ID", "Idaho", 14, 22], ["MT", "Montana", 21, 12],
  ["WY", "Wyoming", 21, 26], ["UT", "Utah", 16, 36], ["AZ", "Arizona", 13, 50],
  ["NM", "New Mexico", 21, 54], ["CO", "Colorado", 23, 41], ["ND", "North Dakota", 29, 10],
  ["SD", "South Dakota", 29, 22], ["NE", "Nebraska", 30, 33], ["KS", "Kansas", 32, 44],
  ["OK", "Oklahoma", 32, 54], ["TX", "Texas", 30, 68], ["MN", "Minnesota", 37, 13],
  ["IA", "Iowa", 37, 29], ["MO", "Missouri", 38, 42], ["AR", "Arkansas", 39, 54],
  ["LA", "Louisiana", 39, 66], ["WI", "Wisconsin", 43, 17], ["IL", "Illinois", 44, 34],
  ["MI", "Michigan", 49, 20], ["IN", "Indiana", 48, 34], ["OH", "Ohio", 53, 32],
  ["KY", "Kentucky", 50, 44], ["TN", "Tennessee", 47, 52], ["MS", "Mississippi", 44, 60],
  ["AL", "Alabama", 48, 62], ["GA", "Georgia", 53, 60], ["FL", "Florida", 57, 75],
  ["SC", "South Carolina", 58, 54], ["NC", "North Carolina", 58, 48], ["VA", "Virginia", 58, 42],
  ["WV", "West Virginia", 54, 39], ["MD", "Maryland", 59, 37], ["DE", "Delaware", 63, 38],
  ["PA", "Pennsylvania", 57, 31], ["NJ", "New Jersey", 63, 32], ["NY", "New York", 60, 25],
  ["CT", "Connecticut", 65, 27], ["RI", "Rhode Island", 68, 27], ["MA", "Massachusetts", 66, 22],
  ["VT", "Vermont", 62, 17], ["NH", "New Hampshire", 66, 16], ["ME", "Maine", 71, 10],
];

// Land borders (classic Risk-style) + AK-WA and HI-CA sea links.
export const RAW_EDGES = [
  ["WA", "ID"], ["WA", "OR"], ["OR", "ID"], ["OR", "NV"], ["OR", "CA"], ["CA", "NV"], ["CA", "AZ"],
  ["NV", "ID"], ["NV", "UT"], ["NV", "AZ"], ["ID", "UT"], ["ID", "WY"], ["ID", "MT"], ["MT", "WY"],
  ["MT", "ND"], ["MT", "SD"], ["WY", "SD"], ["WY", "NE"], ["WY", "CO"], ["WY", "UT"], ["UT", "CO"],
  ["UT", "AZ"], ["AZ", "NM"], ["AZ", "CO"], ["NM", "CO"], ["NM", "OK"], ["NM", "TX"], ["CO", "NE"],
  ["CO", "KS"], ["CO", "OK"], ["ND", "SD"], ["ND", "MN"], ["SD", "NE"], ["SD", "IA"], ["SD", "MN"],
  ["NE", "KS"], ["NE", "MO"], ["NE", "IA"], ["KS", "OK"], ["KS", "MO"], ["OK", "TX"], ["OK", "MO"],
  ["OK", "AR"], ["TX", "AR"], ["TX", "LA"], ["MN", "IA"], ["MN", "WI"], ["IA", "MO"], ["IA", "IL"],
  ["IA", "WI"], ["MO", "AR"], ["MO", "TN"], ["MO", "IL"], ["AR", "LA"], ["AR", "MS"], ["AR", "TN"],
  ["LA", "MS"], ["WI", "IL"], ["WI", "MI"], ["IL", "IN"], ["IL", "KY"], ["MI", "IN"], ["MI", "OH"],
  ["IN", "OH"], ["IN", "KY"], ["OH", "KY"], ["OH", "WV"], ["OH", "PA"], ["KY", "WV"], ["KY", "VA"],
  ["KY", "TN"], ["TN", "VA"], ["TN", "NC"], ["TN", "GA"], ["TN", "AL"], ["TN", "MS"], ["MS", "AL"],
  ["AL", "GA"], ["AL", "FL"], ["GA", "FL"], ["GA", "NC"], ["GA", "SC"], ["SC", "NC"], ["NC", "VA"],
  ["VA", "WV"], ["VA", "MD"], ["WV", "MD"], ["WV", "PA"], ["MD", "PA"], ["MD", "DE"], ["DE", "PA"],
  ["DE", "NJ"], ["PA", "NJ"], ["PA", "NY"], ["NJ", "NY"], ["NY", "CT"], ["NY", "MA"], ["NY", "VT"],
  ["CT", "MA"], ["CT", "RI"], ["RI", "MA"], ["MA", "VT"], ["MA", "NH"], ["VT", "NH"], ["NH", "ME"],
  ["AK", "WA"], ["HI", "CA"],
];

const idx = Object.fromEntries(RAW_STATES.map(([a], i) => [a, i]));
export const STATES = RAW_STATES.map(([abbr, name, x, y]) => ({ abbr, name, x, y }));
export const NEIGHBORS = STATES.map(() => []);
for (const [a, b] of RAW_EDGES) {
  NEIGHBORS[idx[a]].push(idx[b]);
  NEIGHBORS[idx[b]].push(idx[a]);
}
export const STATE_COUNT = STATES.length;
