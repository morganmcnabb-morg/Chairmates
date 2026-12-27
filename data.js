// Everything here is invented sample data.
// Runs: grade is blue/red/black, top and bottom are metres, d is the line drawn on the map.
const RESORTS = {
  larch: {
    name: "Larchhorn",
    lifts: ["M60 172 L128 84", "M128 84 L206 28", "M300 172 L206 28"],
    runs: {
      meadow: { name: "Meadow", grade: "blue", top: 2110, bottom: 1540, d: "M128 84 C96 96 118 126 84 138 S74 164 60 172" },
      ridge: { name: "Ridge", grade: "red", top: 2680, bottom: 2110, d: "M206 28 C184 34 186 56 160 58 S146 80 128 84" },
      north: { name: "North Bowl", grade: "black", top: 2680, bottom: 1540, d: "M206 28 C236 50 212 78 246 94 S262 146 300 172" },
      home: { name: "Long Way Home", grade: "blue", top: 2680, bottom: 1540, d: "M206 28 C194 74 222 104 184 124 S118 150 60 172" }
    }
  },
  stein: {
    name: "Steinalp",
    lifts: ["M170 174 L92 62", "M170 174 L262 40"],
    runs: {
      gully: { name: "Gully", grade: "red", top: 2240, bottom: 1480, d: "M92 62 C72 92 116 104 104 132 S146 160 170 174" },
      sun: { name: "Sunny Side", grade: "blue", top: 2390, bottom: 1480, d: "M262 40 C296 76 250 96 268 126 S206 164 170 174" },
      chute: { name: "The Chute", grade: "black", top: 2390, bottom: 1480, d: "M262 40 C226 62 244 90 212 104 S190 150 170 174" }
    }
  }
};
// runs: [run id, top speed in km/h]
const DAYS = [
  { id: "d1", who: "Noor", tint: "#0b6e69", when: "Today, 15:40", resort: "larch", note: "North Bowl was still soft at two. Go before it gets tracked out.",
    best: 3, runs: [["ridge", 52], ["meadow", 41], ["north", 63], ["north", 67], ["home", 44]],
    likes: 6, comments: [["Theo", "Saving me a lap tomorrow?"], ["Ines", "That second one looked fast"]] },
  { id: "d2", who: "Theo", tint: "#8a3b12", when: "Today, 14:15", resort: "larch", note: "First day back. Legs gone by lunch.",
    best: 1, runs: [["ridge", 38], ["meadow", 35], ["home", 40]],
    likes: 3, comments: [] },
  { id: "d3", who: "Ines", tint: "#5a3d8a", when: "Yesterday, 16:05", resort: "stein", note: "Icy in the morning, perfect after eleven.",
    best: 4, runs: [["gully", 47], ["sun", 45], ["chute", 58], ["gully", 55], ["chute", 71], ["sun", 49]],
    likes: 11, comments: [["Noor", "Chute twice! Respect."]] },
  { id: "d4", who: "Sam", tint: "#345", when: "Saturday, 13:30", resort: "stein", note: "",
    best: 0, runs: [["sun", 33], ["sun", 36]],
    likes: 2, comments: [["Ines", "Two more than last week"]] }
];
// Sample mates for the homepage chairlift, shown until you have a real group.
const LIVE = {
  friends: [
    { who: "Noor", tint: "#0b6e69", where: "Skiing North Bowl", mins: 1 },
    { who: "Theo", tint: "#8a3b12", where: "On the Valley lift", mins: 2 },
    { who: "Ines", tint: "#5a3d8a", where: "Not sharing location", mins: null }
  ]
};
// Friends' profiles.
const PEOPLE = {
  Noor: { tint: "#0b6e69", mountain: "Larchhorn", level: "advanced" },
  Theo: { tint: "#8a3b12", mountain: "Larchhorn", level: "intermediate" },
  Ines: { tint: "#5a3d8a", mountain: "Steinalp", level: "advanced" },
  Sam: { tint: "#345", mountain: "Steinalp", level: "beginner" }
};
