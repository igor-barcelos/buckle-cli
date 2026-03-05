/**
 * Simple example: EN 1993-1-1 I-Profile Bending Check
 * 
 * Standard: EN 1993-1-1:2005 Section 6.2.5
 * 
 * Requirement: M_Ed ≤ M_c,Rd
 *   M_Ed = design bending moment (applied)
 *   M_c,Rd = bending resistance = W_pl × f_y / γ_M0
 */

// Example: HEA 300 profile
const profile = {
  h: 300,    // total height [mm]
  b: 150,    // flange width [mm]
  tw: 8.5,   // web thickness [mm]
  tf: 13,    // flange thickness [mm]
};

// Steel grade S355, thickness 13mm
// From EN 10025 Table 3.1: fy = 355 MPa
const material = {
  fy: 355,  // MPa (yield strength)
  fu: 510,  // MPa (ultimate strength)
};

// Applied design bending moment
const M_Ed = 150;  // kNm

// ============================================
// STEP 1: Calculate plastic section modulus
// ============================================

// For I-section about y-axis (major axis):
// W_pl,y = (b×h²)/4 - ((b-tw)×(h-2tf)²)/4

function calculateWpl(section) {
  const { h, b, tw, tf } = section;
  
  const outer = (b * h * h) / 4;
  const inner = ((b - tw) * (h - 2 * tf) ** 2) / 4;
  const W_pl = (outer - inner) / 1e6;  // convert mm³ to cm³
  
  return W_pl;
}

const W_pl = calculateWpl(profile);
console.log(`Plastic section modulus W_pl = ${W_pl.toFixed(2)} cm³`);

// ============================================
// STEP 2: Calculate bending resistance
// ============================================

const gamma_M0 = 1.0;  // partial safety factor
const M_c_Rd = (W_pl * material.fy) / gamma_M0;

console.log(`\nBending resistance M_c,Rd = ${M_c_Rd.toFixed(2)} kNm`);

// ============================================
// STEP 3: Verify
// ============================================

const utilization = M_Ed / M_c_Rd;

console.log(`\n--- VERIFICATION ---`);
console.log(`Design bending moment M_Ed = ${M_Ed} kNm`);
console.log(`Bending resistance  M_c,Rd = ${M_c_Rd.toFixed(2)} kNm`);
console.log(`\nUtilization ratio = ${utilization.toFixed(3)} (${(utilization * 100).toFixed(1)}%)`);

if (utilization <= 1.0) {
  console.log(`✓ CHECK PASSED: M_Ed ≤ M_c,Rd`);
} else {
  console.log(`✗ CHECK FAILED: M_Ed > M_c,Rd`);
}
