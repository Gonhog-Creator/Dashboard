/**
 * Built-in DSO catalog: all 110 Messier objects + ~70 showpiece NGC/IC targets.
 * ra in decimal hours, dec in decimal degrees. Coordinates are J2000,
 * arcminute-accurate — plenty for visibility planning.
 */

export interface CatalogTarget {
  name: string;
  aliases: string[];
  ra: number; // hours
  dec: number; // degrees
  type: "galaxy" | "nebula" | "cluster" | "planetary" | "snr" | "globular" | "open" | "other";
  mag: number | null;
  /** Exclude from the visibility planner (moving bodies, non-point regions). */
  noPlan?: boolean;
}

export const CATALOG: CatalogTarget[] = [
  // ---- Messier ----
  { name: "M1", aliases: ["Crab Nebula", "NGC 1952"], ra: 5.575, dec: 22.017, type: "snr", mag: 8.4 },
  { name: "M2", aliases: ["NGC 7089"], ra: 21.558, dec: -0.817, type: "globular", mag: 6.5 },
  { name: "M3", aliases: ["NGC 5272"], ra: 13.703, dec: 28.383, type: "globular", mag: 6.2 },
  { name: "M4", aliases: ["NGC 6121"], ra: 16.393, dec: -26.533, type: "globular", mag: 5.9 },
  { name: "M5", aliases: ["NGC 5904"], ra: 15.31, dec: 2.083, type: "globular", mag: 5.9 },
  { name: "M6", aliases: ["Butterfly Cluster", "NGC 6405"], ra: 17.668, dec: -32.217, type: "open", mag: 4.2 },
  { name: "M7", aliases: ["Ptolemy Cluster", "NGC 6475"], ra: 17.898, dec: -34.817, type: "open", mag: 3.3 },
  { name: "M8", aliases: ["Lagoon Nebula", "NGC 6523"], ra: 18.063, dec: -24.383, type: "nebula", mag: 6.0 },
  { name: "M9", aliases: ["NGC 6333"], ra: 17.32, dec: -18.517, type: "globular", mag: 7.7 },
  { name: "M10", aliases: ["NGC 6254"], ra: 16.952, dec: -4.1, type: "globular", mag: 6.6 },
  { name: "M11", aliases: ["Wild Duck Cluster", "NGC 6705"], ra: 18.852, dec: -6.267, type: "open", mag: 6.3 },
  { name: "M12", aliases: ["NGC 6218"], ra: 16.787, dec: -1.95, type: "globular", mag: 6.7 },
  { name: "M13", aliases: ["Great Hercules Cluster", "NGC 6205"], ra: 16.695, dec: 36.467, type: "globular", mag: 5.8 },
  { name: "M14", aliases: ["NGC 6402"], ra: 17.627, dec: -3.25, type: "globular", mag: 7.6 },
  { name: "M15", aliases: ["NGC 7078"], ra: 21.5, dec: 12.167, type: "globular", mag: 6.2 },
  { name: "M16", aliases: ["Eagle Nebula", "NGC 6611"], ra: 18.313, dec: -13.783, type: "nebula", mag: 6.4 },
  { name: "M17", aliases: ["Omega Nebula", "Swan Nebula", "NGC 6618"], ra: 18.347, dec: -16.183, type: "nebula", mag: 6.0 },
  { name: "M18", aliases: ["NGC 6613"], ra: 17.332, dec: -17.133, type: "open", mag: 7.5 },
  { name: "M19", aliases: ["NGC 6273"], ra: 17.043, dec: -26.267, type: "globular", mag: 6.8 },
  { name: "M20", aliases: ["Trifid Nebula", "NGC 6514"], ra: 18.043, dec: -23.033, type: "nebula", mag: 6.3 },
  { name: "M21", aliases: ["NGC 6531"], ra: 18.077, dec: -22.5, type: "open", mag: 6.5 },
  { name: "M22", aliases: ["NGC 6656"], ra: 18.607, dec: -23.9, type: "globular", mag: 5.1 },
  { name: "M23", aliases: ["NGC 6494"], ra: 17.947, dec: -19.017, type: "open", mag: 6.9 },
  { name: "M24", aliases: ["Sagittarius Star Cloud"], ra: 18.282, dec: -18.483, type: "open", mag: 4.6 },
  { name: "M25", aliases: ["IC 4725"], ra: 18.527, dec: -19.25, type: "open", mag: 6.5 },
  { name: "M26", aliases: ["NGC 6694"], ra: 18.753, dec: -9.4, type: "open", mag: 8.0 },
  { name: "M27", aliases: ["Dumbbell Nebula", "NGC 6853"], ra: 19.993, dec: 22.717, type: "planetary", mag: 7.5 },
  { name: "M28", aliases: ["NGC 6626"], ra: 18.408, dec: -24.867, type: "globular", mag: 6.8 },
  { name: "M29", aliases: ["NGC 6913"], ra: 20.398, dec: 38.533, type: "open", mag: 7.1 },
  { name: "M30", aliases: ["NGC 7099"], ra: 21.673, dec: -23.183, type: "globular", mag: 7.2 },
  { name: "M31", aliases: ["Andromeda Galaxy", "NGC 224"], ra: 0.712, dec: 41.267, type: "galaxy", mag: 3.4 },
  { name: "M32", aliases: ["NGC 221"], ra: 0.713, dec: 40.867, type: "galaxy", mag: 8.1 },
  { name: "M33", aliases: ["Triangulum Galaxy", "NGC 598"], ra: 1.565, dec: 30.65, type: "galaxy", mag: 5.7 },
  { name: "M34", aliases: ["NGC 1039"], ra: 2.7, dec: 42.783, type: "open", mag: 5.5 },
  { name: "M35", aliases: ["NGC 2168"], ra: 6.148, dec: 24.333, type: "open", mag: 5.3 },
  { name: "M36", aliases: ["NGC 1960"], ra: 5.602, dec: 34.133, type: "open", mag: 6.3 },
  { name: "M37", aliases: ["NGC 2099"], ra: 5.873, dec: 32.55, type: "open", mag: 6.2 },
  { name: "M38", aliases: ["NGC 1912"], ra: 5.478, dec: 35.833, type: "open", mag: 6.4 },
  { name: "M39", aliases: ["NGC 7092"], ra: 21.537, dec: 48.433, type: "open", mag: 4.6 },
  { name: "M40", aliases: ["Winnecke 4"], ra: 12.373, dec: 58.083, type: "other", mag: 8.4 },
  { name: "M41", aliases: ["NGC 2287"], ra: 6.767, dec: -20.733, type: "open", mag: 4.5 },
  { name: "M42", aliases: ["Orion Nebula", "NGC 1976"], ra: 5.588, dec: -5.383, type: "nebula", mag: 4.0 },
  { name: "M43", aliases: ["De Mairan's Nebula", "NGC 1982"], ra: 5.593, dec: -5.267, type: "nebula", mag: 9.0 },
  { name: "M44", aliases: ["Beehive Cluster", "Praesepe", "NGC 2632"], ra: 8.673, dec: 19.983, type: "open", mag: 3.7 },
  { name: "M45", aliases: ["Pleiades", "Seven Sisters"], ra: 3.783, dec: 24.117, type: "open", mag: 1.6 },
  { name: "M46", aliases: ["NGC 2437"], ra: 7.697, dec: -14.817, type: "open", mag: 6.1 },
  { name: "M47", aliases: ["NGC 2422"], ra: 7.61, dec: -14.5, type: "open", mag: 4.2 },
  { name: "M48", aliases: ["NGC 2548"], ra: 8.23, dec: -5.8, type: "open", mag: 5.5 },
  { name: "M49", aliases: ["NGC 4472"], ra: 12.497, dec: 8.0, type: "galaxy", mag: 8.4 },
  { name: "M50", aliases: ["NGC 2323"], ra: 7.053, dec: -8.333, type: "open", mag: 5.9 },
  { name: "M51", aliases: ["Whirlpool Galaxy", "NGC 5194"], ra: 13.498, dec: 47.2, type: "galaxy", mag: 8.4 },
  { name: "M52", aliases: ["NGC 7654"], ra: 23.403, dec: 61.583, type: "open", mag: 7.3 },
  { name: "M53", aliases: ["NGC 5024"], ra: 13.215, dec: 18.167, type: "globular", mag: 7.6 },
  { name: "M54", aliases: ["NGC 6715"], ra: 18.918, dec: -30.483, type: "globular", mag: 7.6 },
  { name: "M55", aliases: ["NGC 6809"], ra: 19.667, dec: -30.917, type: "globular", mag: 6.3 },
  { name: "M56", aliases: ["NGC 6779"], ra: 19.277, dec: 30.183, type: "globular", mag: 8.3 },
  { name: "M57", aliases: ["Ring Nebula", "NGC 6720"], ra: 18.893, dec: 33.033, type: "planetary", mag: 8.8 },
  { name: "M58", aliases: ["NGC 4579"], ra: 12.628, dec: 11.817, type: "galaxy", mag: 9.7 },
  { name: "M59", aliases: ["NGC 4621"], ra: 12.7, dec: 11.65, type: "galaxy", mag: 9.6 },
  { name: "M60", aliases: ["NGC 4649"], ra: 12.728, dec: 11.55, type: "galaxy", mag: 8.8 },
  { name: "M61", aliases: ["NGC 4303"], ra: 12.365, dec: 4.467, type: "galaxy", mag: 9.7 },
  { name: "M62", aliases: ["NGC 6266"], ra: 17.02, dec: -30.117, type: "globular", mag: 6.5 },
  { name: "M63", aliases: ["Sunflower Galaxy", "NGC 5055"], ra: 13.263, dec: 42.033, type: "galaxy", mag: 8.6 },
  { name: "M64", aliases: ["Black Eye Galaxy", "NGC 4826"], ra: 12.945, dec: 21.683, type: "galaxy", mag: 8.5 },
  { name: "M65", aliases: ["NGC 3623"], ra: 11.315, dec: 13.083, type: "galaxy", mag: 9.3 },
  { name: "M66", aliases: ["NGC 3627"], ra: 11.337, dec: 12.983, type: "galaxy", mag: 8.9 },
  { name: "M67", aliases: ["NGC 2682"], ra: 8.84, dec: 11.817, type: "open", mag: 6.1 },
  { name: "M68", aliases: ["NGC 4590"], ra: 12.658, dec: -26.75, type: "globular", mag: 7.8 },
  { name: "M69", aliases: ["NGC 6637"], ra: 18.523, dec: -32.35, type: "globular", mag: 7.6 },
  { name: "M70", aliases: ["NGC 6681"], ra: 18.72, dec: -32.283, type: "globular", mag: 7.9 },
  { name: "M71", aliases: ["NGC 6838"], ra: 19.897, dec: 18.783, type: "globular", mag: 8.2 },
  { name: "M72", aliases: ["NGC 6981"], ra: 20.892, dec: -12.533, type: "globular", mag: 9.3 },
  { name: "M73", aliases: ["NGC 6994"], ra: 20.982, dec: -12.633, type: "other", mag: 9.0 },
  { name: "M74", aliases: ["Phantom Galaxy", "NGC 628"], ra: 1.612, dec: 15.783, type: "galaxy", mag: 9.4 },
  { name: "M75", aliases: ["NGC 6864"], ra: 20.102, dec: -21.917, type: "globular", mag: 8.5 },
  { name: "M76", aliases: ["Little Dumbbell", "NGC 650"], ra: 1.707, dec: 51.567, type: "planetary", mag: 10.1 },
  { name: "M77", aliases: ["NGC 1068"], ra: 2.712, dec: -0.017, type: "galaxy", mag: 8.9 },
  { name: "M78", aliases: ["NGC 2068"], ra: 5.778, dec: 0.05, type: "nebula", mag: 8.3 },
  { name: "M79", aliases: ["NGC 1904"], ra: 5.408, dec: -24.55, type: "globular", mag: 7.7 },
  { name: "M80", aliases: ["NGC 6093"], ra: 16.283, dec: -22.983, type: "globular", mag: 7.3 },
  { name: "M81", aliases: ["Bode's Galaxy", "NGC 3031"], ra: 9.927, dec: 69.067, type: "galaxy", mag: 6.9 },
  { name: "M82", aliases: ["Cigar Galaxy", "NGC 3034"], ra: 9.93, dec: 69.683, type: "galaxy", mag: 8.4 },
  { name: "M83", aliases: ["Southern Pinwheel", "NGC 5236"], ra: 13.617, dec: -29.867, type: "galaxy", mag: 7.5 },
  { name: "M84", aliases: ["NGC 4374"], ra: 12.418, dec: 12.883, type: "galaxy", mag: 9.1 },
  { name: "M85", aliases: ["NGC 4382"], ra: 12.423, dec: 18.183, type: "galaxy", mag: 9.1 },
  { name: "M86", aliases: ["NGC 4406"], ra: 12.437, dec: 12.95, type: "galaxy", mag: 8.9 },
  { name: "M87", aliases: ["Virgo A", "NGC 4486"], ra: 12.513, dec: 12.4, type: "galaxy", mag: 8.6 },
  { name: "M88", aliases: ["NGC 4501"], ra: 12.533, dec: 14.417, type: "galaxy", mag: 9.6 },
  { name: "M89", aliases: ["NGC 4552"], ra: 12.595, dec: 12.55, type: "galaxy", mag: 9.8 },
  { name: "M90", aliases: ["NGC 4569"], ra: 12.613, dec: 13.167, type: "galaxy", mag: 9.5 },
  { name: "M91", aliases: ["NGC 4548"], ra: 12.59, dec: 14.5, type: "galaxy", mag: 10.2 },
  { name: "M92", aliases: ["NGC 6341"], ra: 17.285, dec: 43.133, type: "globular", mag: 6.4 },
  { name: "M93", aliases: ["NGC 2447"], ra: 7.743, dec: -23.867, type: "open", mag: 6.0 },
  { name: "M94", aliases: ["NGC 4736"], ra: 12.848, dec: 41.117, type: "galaxy", mag: 8.2 },
  { name: "M95", aliases: ["NGC 3351"], ra: 10.733, dec: 11.7, type: "galaxy", mag: 9.7 },
  { name: "M96", aliases: ["NGC 3368"], ra: 10.78, dec: 11.817, type: "galaxy", mag: 9.2 },
  { name: "M97", aliases: ["Owl Nebula", "NGC 3587"], ra: 11.247, dec: 55.017, type: "planetary", mag: 9.9 },
  { name: "M98", aliases: ["NGC 4192"], ra: 12.23, dec: 14.9, type: "galaxy", mag: 10.1 },
  { name: "M99", aliases: ["NGC 4254"], ra: 12.313, dec: 14.417, type: "galaxy", mag: 9.9 },
  { name: "M100", aliases: ["NGC 4321"], ra: 12.382, dec: 15.817, type: "galaxy", mag: 9.3 },
  { name: "M101", aliases: ["Pinwheel Galaxy", "NGC 5457"], ra: 14.053, dec: 54.35, type: "galaxy", mag: 7.9 },
  { name: "M102", aliases: ["Spindle Galaxy", "NGC 5866"], ra: 15.108, dec: 55.767, type: "galaxy", mag: 9.9 },
  { name: "M103", aliases: ["NGC 581"], ra: 1.553, dec: 60.7, type: "open", mag: 7.4 },
  { name: "M104", aliases: ["Sombrero Galaxy", "NGC 4594"], ra: 12.667, dec: -11.617, type: "galaxy", mag: 8.0 },
  { name: "M105", aliases: ["NGC 3379"], ra: 10.797, dec: 12.583, type: "galaxy", mag: 9.3 },
  { name: "M106", aliases: ["NGC 4258"], ra: 12.317, dec: 47.3, type: "galaxy", mag: 8.4 },
  { name: "M107", aliases: ["NGC 6171"], ra: 16.542, dec: -13.083, type: "globular", mag: 7.9 },
  { name: "M108", aliases: ["NGC 3556"], ra: 11.192, dec: 55.667, type: "galaxy", mag: 10.0 },
  { name: "M109", aliases: ["NGC 3992"], ra: 11.96, dec: 53.383, type: "galaxy", mag: 9.8 },
  { name: "M110", aliases: ["NGC 205"], ra: 0.673, dec: 41.683, type: "galaxy", mag: 8.1 },

  // ---- Showpiece NGC / IC / Sharpless ----
  { name: "NGC 7000", aliases: ["North America Nebula"], ra: 20.98, dec: 44.333, type: "nebula", mag: 4.0 },
  { name: "NGC 6960", aliases: ["Western Veil", "Witch's Broom"], ra: 20.76, dec: 30.717, type: "snr", mag: 7.0 },
  { name: "NGC 6992", aliases: ["Eastern Veil"], ra: 20.938, dec: 31.367, type: "snr", mag: 7.0 },
  { name: "IC 434", aliases: ["Horsehead Nebula region"], ra: 5.683, dec: -2.45, type: "nebula", mag: 7.3 },
  { name: "NGC 1499", aliases: ["California Nebula"], ra: 4.05, dec: 36.417, type: "nebula", mag: 6.0 },
  { name: "NGC 2244", aliases: ["Rosette Cluster"], ra: 6.533, dec: 4.85, type: "open", mag: 4.8 },
  { name: "NGC 2237", aliases: ["Rosette Nebula"], ra: 6.517, dec: 5.05, type: "nebula", mag: null },
  { name: "NGC 869", aliases: ["Double Cluster h Persei"], ra: 2.317, dec: 57.117, type: "open", mag: 5.3 },
  { name: "NGC 884", aliases: ["Double Cluster chi Persei"], ra: 2.373, dec: 57.117, type: "open", mag: 6.1 },
  { name: "NGC 253", aliases: ["Sculptor Galaxy", "Silver Coin"], ra: 0.792, dec: -25.283, type: "galaxy", mag: 7.1 },
  { name: "IC 1396", aliases: ["Elephant's Trunk region"], ra: 21.652, dec: 57.5, type: "nebula", mag: 3.5 },
  { name: "NGC 6888", aliases: ["Crescent Nebula", "C27", "C 27"], ra: 20.2, dec: 38.35, type: "nebula", mag: 7.4 },
  { name: "NGC 7635", aliases: ["Bubble Nebula"], ra: 23.345, dec: 61.2, type: "nebula", mag: 10.0 },
  { name: "NGC 891", aliases: ["Silver Sliver"], ra: 2.377, dec: 42.35, type: "galaxy", mag: 10.0 },
  { name: "NGC 4565", aliases: ["Needle Galaxy"], ra: 12.605, dec: 25.983, type: "galaxy", mag: 9.6 },
  { name: "NGC 5139", aliases: ["Omega Centauri"], ra: 13.447, dec: -47.483, type: "globular", mag: 3.9 },
  { name: "NGC 3372", aliases: ["Eta Carinae Nebula"], ra: 10.752, dec: -59.867, type: "nebula", mag: 1.0 },
  { name: "NGC 7293", aliases: ["Helix Nebula"], ra: 22.493, dec: -20.833, type: "planetary", mag: 7.3 },
  { name: "NGC 2264", aliases: ["Christmas Tree Cluster", "Cone Nebula"], ra: 6.685, dec: 9.883, type: "open", mag: 3.9 },
  { name: "NGC 2024", aliases: ["Flame Nebula"], ra: 5.698, dec: -1.85, type: "nebula", mag: null },
  { name: "NGC 1977", aliases: ["Running Man Nebula"], ra: 5.588, dec: -4.85, type: "nebula", mag: 7.0 },
  { name: "IC 1805", aliases: ["Heart Nebula"], ra: 2.545, dec: 61.45, type: "nebula", mag: 6.5 },
  { name: "IC 1848", aliases: ["Soul Nebula"], ra: 2.855, dec: 60.433, type: "nebula", mag: 6.5 },
  { name: "NGC 7023", aliases: ["Iris Nebula"], ra: 21.027, dec: 68.167, type: "nebula", mag: 7.1 },
  { name: "NGC 7380", aliases: ["Wizard Nebula"], ra: 22.783, dec: 58.1, type: "nebula", mag: 7.2 },
  { name: "NGC 281", aliases: ["Pacman Nebula"], ra: 0.88, dec: 56.617, type: "nebula", mag: 7.4 },
  { name: "NGC 7822", aliases: ["Cosmic Question Mark"], ra: 0.06, dec: 68.617, type: "nebula", mag: null },
  { name: "IC 410", aliases: ["Tadpoles Nebula"], ra: 5.377, dec: 33.517, type: "nebula", mag: 7.5 },
  { name: "IC 405", aliases: ["Flaming Star Nebula"], ra: 5.27, dec: 34.267, type: "nebula", mag: 6.0 },
  { name: "NGC 2359", aliases: ["Thor's Helmet"], ra: 7.308, dec: -13.217, type: "nebula", mag: 11.0 },
  { name: "NGC 2903", aliases: [], ra: 9.537, dec: 21.5, type: "galaxy", mag: 8.9 },
  { name: "NGC 3628", aliases: ["Hamburger Galaxy"], ra: 11.338, dec: 13.583, type: "galaxy", mag: 9.5 },
  { name: "NGC 5907", aliases: ["Splinter Galaxy"], ra: 15.265, dec: 56.317, type: "galaxy", mag: 10.3 },
  { name: "NGC 7331", aliases: ["Deer Lick Galaxy"], ra: 22.618, dec: 34.417, type: "galaxy", mag: 9.5 },
  { name: "NGC 7479", aliases: ["Superman Galaxy"], ra: 23.082, dec: 12.317, type: "galaxy", mag: 10.9 },
  { name: "NGC 7662", aliases: ["Blue Snowball"], ra: 23.432, dec: 42.55, type: "planetary", mag: 8.3 },
  { name: "NGC 1333", aliases: ["Embryo Nebula"], ra: 3.488, dec: 31.417, type: "nebula", mag: 5.6 },
  { name: "Sh2-132", aliases: ["Lion Nebula"], ra: 22.32, dec: 56.083, type: "nebula", mag: null },
  { name: "NGC 2174", aliases: ["Monkey Head Nebula", "NGC 2175"], ra: 6.152, dec: 20.633, type: "nebula", mag: 6.8 },
  { name: "NGC 2403", aliases: [], ra: 7.615, dec: 65.6, type: "galaxy", mag: 8.4 },
  { name: "NGC 2841", aliases: [], ra: 9.368, dec: 50.967, type: "galaxy", mag: 9.2 },
  { name: "NGC 3184", aliases: [], ra: 10.302, dec: 41.417, type: "galaxy", mag: 9.8 },
  { name: "NGC 4244", aliases: ["Silver Needle Galaxy"], ra: 12.292, dec: 37.8, type: "galaxy", mag: 10.2 },
  { name: "NGC 4631", aliases: ["Whale Galaxy"], ra: 12.702, dec: 32.533, type: "galaxy", mag: 9.3 },
  { name: "NGC 4656", aliases: ["Hockey Stick Galaxy"], ra: 12.733, dec: 32.167, type: "galaxy", mag: 10.4 },
  { name: "NGC 5005", aliases: [], ra: 13.182, dec: 37.05, type: "galaxy", mag: 9.8 },
  { name: "NGC 5033", aliases: [], ra: 13.227, dec: 36.6, type: "galaxy", mag: 10.1 },
  { name: "NGC 6946", aliases: ["Fireworks Galaxy"], ra: 20.582, dec: 60.15, type: "galaxy", mag: 8.9 },
  { name: "NGC 7789", aliases: ["Caroline's Rose"], ra: 23.952, dec: 56.717, type: "open", mag: 6.7 },
  { name: "IC 5146", aliases: ["Cocoon Nebula"], ra: 21.89, dec: 47.267, type: "nebula", mag: 7.2 },
  { name: "NGC 6826", aliases: ["Blinking Planetary"], ra: 19.745, dec: 50.517, type: "planetary", mag: 8.8 },
  { name: "NGC 6543", aliases: ["Cat's Eye Nebula"], ra: 17.975, dec: 66.633, type: "planetary", mag: 8.1 },
  { name: "NGC 2392", aliases: ["Eskimo Nebula"], ra: 7.485, dec: 20.917, type: "planetary", mag: 9.2 },
  { name: "NGC 3242", aliases: ["Ghost of Jupiter"], ra: 10.415, dec: -18.633, type: "planetary", mag: 7.8 },
  { name: "NGC 2070", aliases: ["Tarantula Nebula"], ra: 5.645, dec: -69.1, type: "nebula", mag: 8.0 },
  { name: "NGC 1365", aliases: [], ra: 3.56, dec: -36.133, type: "galaxy", mag: 9.5 },
  { name: "NGC 1232", aliases: ["Eye of God Galaxy"], ra: 3.165, dec: -20.583, type: "galaxy", mag: 9.9 },
  { name: "NGC 2997", aliases: [], ra: 9.762, dec: -31.183, type: "galaxy", mag: 9.4 },
  { name: "NGC 4945", aliases: [], ra: 13.087, dec: -49.467, type: "galaxy", mag: 8.4 },
  { name: "NGC 6744", aliases: [], ra: 19.165, dec: -63.85, type: "galaxy", mag: 8.3 },
  { name: "NGC 55", aliases: [], ra: 0.248, dec: -39.217, type: "galaxy", mag: 7.9 },
  { name: "NGC 300", aliases: [], ra: 0.915, dec: -37.683, type: "galaxy", mag: 8.1 },
  { name: "NGC 247", aliases: [], ra: 0.785, dec: -20.75, type: "galaxy", mag: 9.1 },
  { name: "NGC 1097", aliases: [], ra: 2.772, dec: -30.283, type: "galaxy", mag: 9.3 },
  { name: "NGC 1672", aliases: [], ra: 4.762, dec: -59.25, type: "galaxy", mag: 9.7 },
  { name: "NGC 2442", aliases: ["Meathook Galaxy"], ra: 7.607, dec: -69.533, type: "galaxy", mag: 10.4 },
  { name: "NGC 772", aliases: ["Fiddlehead Galaxy", "Arp 78"], ra: 1.988, dec: 19.008, type: "galaxy", mag: 10.3 },
  { name: "IC 5070", aliases: ["Pelican Nebula"], ra: 20.85, dec: 44.35, type: "nebula", mag: 8.0 },
  { name: "IC 443", aliases: ["Jellyfish Nebula"], ra: 6.28, dec: 22.52, type: "snr", mag: null },
  { name: "IC 4592", aliases: ["Blue Horsehead Nebula"], ra: 16.2, dec: -19.45, type: "nebula", mag: null },
  { name: "IC 1318", aliases: ["Gamma Cygni Nebula"], ra: 20.36, dec: 40.2, type: "nebula", mag: null },
  { name: "SH2-114", aliases: ["Flying Dragon Nebula"], ra: 21.65, dec: 47.5, type: "nebula", mag: null },
  { name: "Sh2-240", aliases: ["Spaghetti Nebula", "Simeis 147"], ra: 5.65, dec: 28.05, type: "snr", mag: null },
  { name: "IC 417", aliases: ["Spider Nebula"], ra: 5.472, dec: 34.4, type: "nebula", mag: null },
  { name: "NGC 1316", aliases: ["Fornax A"], ra: 3.38, dec: -37.2, type: "galaxy", mag: 8.9 },
  { name: "NGC 6910", aliases: ["Rocking Horse Cluster"], ra: 20.38, dec: 40.77, type: "open", mag: 7.4 },
  { name: "NGC 1893", aliases: ["Tadpole Cluster"], ra: 5.37, dec: 33.4, type: "open", mag: 7.5 },
  { name: "AE Aurigae", aliases: ["Flaming Star"], ra: 5.27, dec: 34.3, type: "other", mag: 6.0 },
  // Comet — ra/dec is a fixed snapshot, not meaningful for a moving body.
  { name: "C2025 A6 (Lemmon)", aliases: ["Comet Lemmon", "C/2025 A6"], ra: 0, dec: 0, type: "other", mag: null, noPlan: true },
  { name: "Markarian's Chain", aliases: ["Markarian's Chain", "Eyes Galaxies region"], ra: 12.43, dec: 13.15, type: "galaxy", mag: null },
];

const byName = new Map<string, CatalogTarget>();
for (const t of CATALOG) {
  byName.set(normalizeKey(t.name), t);
  for (const a of t.aliases) byName.set(normalizeKey(a), t);
}

/** Uppercase, strip everything non-alphanumeric: "M 1" -> "M1", "IC 1805" -> "IC1805". */
function normalizeKey(name: string): string {
  return name.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** Extract a catalog designator like M31, NGC 224, IC 1805, Sh2-132, C27. */
export function extractCatalogId(name: string): string | null {
  const m = /(?:^|[^A-Z0-9])(M|NGC|IC|SH\s*-?\s*2?|C)\s*-?\s*(\d+)/i.exec(name);
  if (!m) return null;
  const prefix = m[1].toUpperCase().replace(/[^A-Z0-9]/g, "");
  return `${prefix}${m[2]}`;
}

/**
 * Resolve a raw OBJECT/folder name to a catalog entry.
 * Tries the full normalized name, then an embedded catalog designator
 * (so "IC 1805 - Heart Nebula" -> IC 1805).
 */
export function findInCatalog(name: string): CatalogTarget | undefined {
  const direct = byName.get(normalizeKey(name));
  if (direct) return direct;
  const id = extractCatalogId(name);
  return id ? byName.get(id) : undefined;
}

/** Whole-string catalog designator, e.g. "NGC 224", "M31", "IC 1805", "C27". */
const DESIGNATOR =
  /^(M|NGC|IC|SH\s*-?\s*2?|C|LDN|LBN|B|VDB|ARP|PGC)\s*-?\s*\d+[A-Z]?$/i;

/** First alias that isn't a catalog designator — the target's common name. */
export function commonName(t: CatalogTarget): string | null {
  return t.aliases.find((a) => !DESIGNATOR.test(a.trim())) ?? null;
}

/** Common name for any raw/canonical target name, or null when unknown. */
export function commonNameFor(name: string): string | null {
  const entry = findInCatalog(name);
  return entry ? commonName(entry) : null;
}
