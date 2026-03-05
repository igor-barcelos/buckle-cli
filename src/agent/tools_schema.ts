import { Type } from "@mariozechner/pi-ai";

// ═══════════════════════════════════════════════════════════════════════════════
// EN 1993-1-1:2005 Steel Design Check Schemas
// ═══════════════════════════════════════════════════════════════════════════════

const SteelGrade = Type.Union([
  Type.Literal("S235"),
  Type.Literal("S275"),
  Type.Literal("S355"),
  Type.Literal("S450"),
  Type.Literal("S275N"),
  Type.Literal("S355N"),
  Type.Literal("S460N"),
], { description: "Steel grade per EN 10025. Common: S235, S275, S355" });

const SectionType = Type.Union([
  Type.Literal("I_section"),
  Type.Literal("hollow_circular"),
  Type.Literal("hollow_rectangular"),
  Type.Literal("custom"),
], { description: "Cross-section type" });

const ISectionGeometry = Type.Object({
  h: Type.Number({ description: "Total height in mm" }),
  b: Type.Number({ description: "Flange width in mm" }),
  tw: Type.Number({ description: "Web thickness in mm" }),
  tf: Type.Number({ description: "Flange thickness in mm" }),
  r: Type.Optional(Type.Number({ description: "Root radius in mm" })),
});

const HollowCircularGeometry = Type.Object({
  D: Type.Number({ description: "Outer diameter in mm" }),
  t: Type.Number({ description: "Wall thickness in mm" }),
});

const HollowRectangularGeometry = Type.Object({
  B: Type.Number({ description: "Width (outer) in mm" }),
  H: Type.Number({ description: "Height (outer) in mm" }),
  t: Type.Number({ description: "Wall thickness in mm" }),
  r_outer: Type.Optional(Type.Number({ description: "Outer corner radius in mm" })),
});

const CustomSectionProperties = Type.Object({
  A: Type.Number({ description: "Cross-sectional area in mm²" }),
  Iy: Type.Number({ description: "Second moment of area about y-axis in mm⁴" }),
  Iz: Type.Number({ description: "Second moment of area about z-axis in mm⁴" }),
  Wpl_y: Type.Number({ description: "Plastic section modulus about y-axis in mm³" }),
  Wpl_z: Type.Number({ description: "Plastic section modulus about z-axis in mm³" }),
  Wel_y: Type.Number({ description: "Elastic section modulus about y-axis in mm³" }),
  Wel_z: Type.Number({ description: "Elastic section modulus about z-axis in mm³" }),
  Av_y: Type.Optional(Type.Number({ description: "Shear area for y-direction in mm²" })),
  Av_z: Type.Optional(Type.Number({ description: "Shear area for z-direction in mm²" })),
});

/**
 * EN 1993-1-1 Member Check - Complete verification (RECOMMENDED)
 */
export const en1993_member = Type.Object({
  section_type: SectionType,
  steel_grade: Type.Optional(SteelGrade),
  // Design actions
  n_ed_kn: Type.Optional(Type.Number({ description: "Axial force in kN. Positive=compression" })),
  my_ed_knm: Type.Optional(Type.Number({ description: "Bending moment about y-axis in kNm" })),
  mz_ed_knm: Type.Optional(Type.Number({ description: "Bending moment about z-axis in kNm" })),
  vy_ed_kn: Type.Optional(Type.Number({ description: "Shear force in y-direction in kN" })),
  vz_ed_kn: Type.Optional(Type.Number({ description: "Shear force in z-direction in kN" })),
  // Section geometry (one of these based on section_type)
  i_section: Type.Optional(ISectionGeometry),
  hollow_circular: Type.Optional(HollowCircularGeometry),
  hollow_rectangular: Type.Optional(HollowRectangularGeometry),
  custom_properties: Type.Optional(CustomSectionProperties),
  // Safety factors
  gamma_m0: Type.Optional(Type.Number({ description: "Partial factor γ_M0 (default 1.0)" })),
});

/**
 * EN 1993-1-1 Compression Check
 */
export const en1993_compression = Type.Object({
  n_ed_kn: Type.Number({ description: "Design axial compression force in kN" }),
  section_type: SectionType,
  steel_grade: SteelGrade,
  thickness_mm: Type.Number({ description: "Governing thickness for material properties in mm" }),
  i_section: Type.Optional(ISectionGeometry),
  hollow_circular: Type.Optional(HollowCircularGeometry),
  hollow_rectangular: Type.Optional(HollowRectangularGeometry),
  area_mm2: Type.Optional(Type.Number({ description: "Cross-sectional area in mm² (if not from geometry)" })),
  gamma_m0: Type.Optional(Type.Number({ description: "Partial factor γ_M0 (default 1.0)" })),
});

/**
 * EN 1993-1-1 Bending Check
 */
export const en1993_bending = Type.Object({
  m_ed_knm: Type.Number({ description: "Design bending moment in kNm" }),
  axis: Type.Optional(Type.Union([Type.Literal("y"), Type.Literal("z")], { description: "Bending axis (default y)" })),
  section_type: SectionType,
  steel_grade: SteelGrade,
  thickness_mm: Type.Number({ description: "Governing thickness in mm" }),
  i_section: Type.Optional(ISectionGeometry),
  hollow_circular: Type.Optional(HollowCircularGeometry),
  hollow_rectangular: Type.Optional(HollowRectangularGeometry),
  wpl_mm3: Type.Optional(Type.Number({ description: "Plastic section modulus in mm³" })),
  gamma_m0: Type.Optional(Type.Number({ description: "Partial factor γ_M0 (default 1.0)" })),
});

/**
 * EN 1993-1-1 Shear Check
 */
export const en1993_shear = Type.Object({
  v_ed_kn: Type.Number({ description: "Design shear force in kN" }),
  section_type: SectionType,
  steel_grade: SteelGrade,
  thickness_mm: Type.Number({ description: "Governing thickness in mm" }),
  i_section: Type.Optional(ISectionGeometry),
  hollow_circular: Type.Optional(HollowCircularGeometry),
  hollow_rectangular: Type.Optional(HollowRectangularGeometry),
  av_mm2: Type.Optional(Type.Number({ description: "Shear area in mm²" })),
  gamma_m0: Type.Optional(Type.Number({ description: "Partial factor γ_M0 (default 1.0)" })),
});

/**
 * EN 1993-1-1 Material Properties
 */
export const en1993_material = Type.Object({
  steel_grade: SteelGrade,
  thickness_mm: Type.Number({ description: "Plate thickness in mm (affects fy for t>40mm)" }),
});

// ═══════════════════════════════════════════════════════════════════════════════
// OpenSeesPy Tool Schema
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * OpenSeesPy Tool Schema
 *
 * UNITS CONVENTION:
 * - Geometry/Coordinates: meters (m)
 * - Section dimensions: millimeters (mm) - internally converted to meters
 * - Material properties: E in Pascals (Pa), nu dimensionless
 * - Forces: Newtons (N)
 * - Moments: Newton-meters (N·m)
 * - Boundary conditions: dimensionless (1=fixed, 0=free)
 */
export const openseespy = Type.Object({
  model: Type.Object({
    nodes: Type.Array(Type.Object({
      id: Type.Number({ description: "Unique node ID" }),
      x: Type.Number({ description: "X coordinate in meters (m)" }),
      y: Type.Number({ description: "Y coordinate in meters (m)" }),
      z: Type.Number({ description: "Z coordinate in meters (m)" }),
      name: Type.Optional(Type.String({ description: "Node name" })),
    })),
    members: Type.Array(Type.Object({
      id: Type.Number({ description: "Unique member ID" }),
      label: Type.Optional(Type.String({ description: "Member label" })),
      nodei: Type.Object({
        id: Type.Number(),
        x: Type.Number({ description: "X coordinate in meters (m)" }),
        y: Type.Number({ description: "Y coordinate in meters (m)" }),
        z: Type.Number({ description: "Z coordinate in meters (m)" }),
      }),
      nodej: Type.Object({
        id: Type.Number(),
        x: Type.Number({ description: "X coordinate in meters (m)" }),
        y: Type.Number({ description: "Y coordinate in meters (m)" }),
        z: Type.Number({ description: "Z coordinate in meters (m)" }),
      }),
      section: Type.Number({ description: "Section ID" }),
      vecxz: Type.Array(Type.Number(), { description: "Local Z axis vector [x,y,z] - dimensionless direction vector" }),
      release: Type.Optional(Type.String({ description: "End releases: fixed-fixed, pinned-fixed, fixed-pinned, pinned-pinned" })),
    })),
    sections: Type.Array(Type.Object({
      id: Type.Number({ description: "Section ID" }),
      name: Type.String({ description: "Section name" }),
      type: Type.String({ description: "Section type: Rectangular, Circular, HollowCircular, I" }),
      material: Type.Object({
        E: Type.Number({ description: "Young's modulus in Pascals (Pa). Example: 30e9 Pa = 30 GPa" }),
        nu: Type.Number({ description: "Poisson's ratio - dimensionless. Example: 0.2" }),
      }),
      // Section dimensions in millimeters (mm) - added via additionalProperties
      // Examples: width=400 → 400mm, height=400 → 400mm, diameter=300 → 300mm
    }, { additionalProperties: true })),
    loads: Type.Array(Type.Object({
      id: Type.Number({ description: "Load ID" }),
      name: Type.Optional(Type.String({ description: "Load name" })),
      type: Type.String({ description: "Load type: nodal, distributed" }),
      targets: Type.Array(Type.Number(), { description: "Target node IDs" }),
      value: Type.Object({
        x: Type.Number({ description: "Force in X direction in Newtons (kN). Negative = opposite direction" }),
        y: Type.Number({ description: "Force in Y direction in Newtons (kN). Negative = downward (gravity)" }),
        z: Type.Number({ description: "Force in Z direction in Newtons (kN). Negative = opposite direction" }),
      }),
      // For moments, use Newton-meters (N·m)
    })),
    boundary_conditions: Type.Array(Type.Object({
      id: Type.Number({ description: "BC ID" }),
      name: Type.Optional(Type.String({ description: "BC name" })),
      type: Type.Optional(Type.String({ description: "BC type: fixed, pinned, roller, elastic" })),
      targets: Type.Array(Type.Number(), { description: "Target node IDs" }),
      dx: Type.Number({ description: "X translation constraint - dimensionless (1=fixed/constrained, 0=free)" }),
      dy: Type.Number({ description: "Y translation constraint - dimensionless (1=fixed/constrained, 0=free)" }),
      dz: Type.Number({ description: "Z translation constraint - dimensionless (1=fixed/constrained, 0=free)" }),
      rx: Type.Number({ description: "X rotation constraint - dimensionless (1=fixed/constrained, 0=free)" }),
      ry: Type.Number({ description: "Y rotation constraint - dimensionless (1=fixed/constrained, 0=free)" }),
      rz: Type.Number({ description: "Z rotation constraint - dimensionless (1=fixed/constrained, 0=free)" }),
    })),
  }),
});
