# Plan: EN 1993-1-1:2005 Buckling Resistance Implementation

## Overview

Implement column buckling verification (§6.3.1) according to EN 1993-1-1:2005. The implementation follows blueprints library patterns for future PR contribution.

## Status Summary

| Phase | Description | Status |
|-------|-------------|--------|
| Phase 1 | Core formulas (6.46, 6.47, 6.49, 6.50) | ✅ DONE |
| Phase 2 | Table 6.2 buckling curve selection | ✅ DONE |
| Phase 3 | Section properties (radius of gyration) | ✅ DONE |
| Phase 4 | Service integration (check_buckling) | ✅ DONE |
| Phase 5 | API schema & routes | ⏳ PENDING |
| Phase 6 | LLM Tools (agent integration) | ⏳ PENDING |
| Phase 7 | Testing & validation | ⏳ PENDING |
| Future | Blueprints library PR | ⏳ PENDING |

---

## Formulas to Implement

### From the Eurocode PDF (§6.3.1)

| Formula | Description | Type | Status |
|---------|-------------|------|--------|
| **6.46** | N_Ed / N_b,Rd ≤ 1.0 | ComparisonFormula (unity check) | ✅ |
| **6.47** | N_b,Rd = χ·A·f_y / γ_M1 | Formula (Class 1,2,3) | ✅ |
| **6.48** | N_b,Rd = χ·A_eff·f_y / γ_M1 | Formula (Class 4) | ✅ |
| **6.49** | χ = 1 / (Φ + √(Φ² - λ̄²)), χ ≤ 1.0 | Formula (reduction factor) | ✅ |
| **Φ** | Φ = 0.5[1 + α(λ̄ - 0.2) + λ̄²] | Helper formula | ✅ |
| **6.50** | λ̄ = √(A·f_y / N_cr) = L_cr / (i·λ_1) | Formula (slenderness, Class 1,2,3) | ✅ |
| **6.51** | λ̄ for Class 4 | Formula (slenderness, Class 4) | ⏳ |
| **N_cr** | N_cr = π²·E·I / L_cr² | Euler critical load | ✅ |
| **λ_1** | λ_1 = π·√(E/f_y) = 93.9·ε | Reference slenderness | ✅ |
| **ε** | ε = √(235/f_y) | Steel factor | ✅ |

### Tables Implemented

| Table | Description | Status |
|-------|-------------|--------|
| **6.1** | Imperfection factors α for buckling curves (a₀=0.13, a=0.21, b=0.34, c=0.49, d=0.76) | ✅ |
| **6.2** | Buckling curve selection based on section type, limits, axis, and steel grade | ✅ |

---

## Completed Implementation

### Files Created/Modified

| File | Status | Description |
|------|--------|-------------|
| `en_1993_1_1_2005/table_6_1.py` | ✅ CREATED | BucklingCurve enum, IMPERFECTION_FACTORS, get_imperfection_factor() |
| `en_1993_1_1_2005/table_6_2.py` | ✅ CREATED | SectionType enum, get_buckling_curve() with full Table 6.2 logic |
| `en_1993_1_1_2005/formula_6_46.py` | ✅ CREATED | check_buckling_resistance() unity check |
| `en_1993_1_1_2005/formula_6_47.py` | ✅ CREATED | calculate_N_b_Rd(), calculate_buckling_resistance_full() |
| `en_1993_1_1_2005/formula_6_49.py` | ✅ CREATED | calculate_phi(), calculate_chi(), calculate_chi_from_alpha() |
| `en_1993_1_1_2005/formula_6_50.py` | ✅ CREATED | calculate_epsilon(), calculate_lambda_1(), calculate_lambda_bar(), calculate_N_cr() |
| `en_1993_1_1_2005/section_properties.py` | ✅ MODIFIED | Added i_y_mm, i_z_mm to all section types |
| `en_1993_1_1_2005/steel_checks.py` | ✅ MODIFIED | Added check_buckling() method |
| `en_1993_1_1_2005/__init__.py` | ✅ MODIFIED | Exported all new buckling functions |

---

## Phase 5: API Schema & Route (PENDING)

### Schema Definition

Add to `buckle/backend/schemas/en_1993_1_1_2005.py`:

```python
from pydantic import BaseModel, Field
from typing import Optional, Literal
from enum import Enum

class SectionTypeEnum(str, Enum):
    I_SECTION = "I_section"
    HOLLOW_CIRCULAR = "hollow_circular"
    HOLLOW_RECTANGULAR = "hollow_rectangular"
    CUSTOM = "custom"

class SteelGradeEnum(str, Enum):
    S235 = "S235"
    S275 = "S275"
    S355 = "S355"
    S420 = "S420"
    S460 = "S460"

class ISectionGeometry(BaseModel):
    h: float = Field(..., description="Total height [mm]")
    b: float = Field(..., description="Flange width [mm]")
    tw: float = Field(..., description="Web thickness [mm]")
    tf: float = Field(..., description="Flange thickness [mm]")
    r: float = Field(0, description="Root radius [mm]")

class BucklingCheckRequest(BaseModel):
    n_ed_kn: float = Field(..., description="Design axial compression force [kN]")
    l_cr_y_mm: float = Field(..., description="Buckling length about y-axis [mm]")
    l_cr_z_mm: float = Field(..., description="Buckling length about z-axis [mm]")
    section_type: SectionTypeEnum
    steel_grade: SteelGradeEnum
    i_section: Optional[ISectionGeometry] = None
    hollow_circular: Optional[dict] = None
    hollow_rectangular: Optional[dict] = None
    custom_props: Optional[dict] = None
    gamma_m1: float = Field(1.0, description="Partial factor γ_M1")
```

### Route Definition

Add to `buckle/backend/routes/en_1993_1_1_2005.py`:

```python
from fastapi import APIRouter
from ..schemas.en_1993_1_1_2005 import BucklingCheckRequest
from ..services.eurocode.en_1993_1_1_2005 import SteelCheckService

router = APIRouter(prefix="/eurocode/en-1993-1-1", tags=["EN 1993-1-1"])

@router.post("/check/buckling")
async def check_buckling(request: BucklingCheckRequest):
    """
    Check flexural buckling resistance per EN 1993-1-1:2005 §6.3.1.

    Calculates N_b,Rd = χ·A·f_y / γ_M1 and verifies N_Ed / N_b,Rd ≤ 1.0
    """
    service = SteelCheckService()
    return service.check_buckling(request.model_dump())
```

---

## Phase 6: LLM Tools (PENDING)

### Tool Schema

Add to `src/agent/tools_schema.ts`:

```typescript
export const bucklingCheckSchema = {
  name: "buckling_check",
  description: `Check flexural buckling resistance per EN 1993-1-1:2005 §6.3.1.

Calculates design buckling resistance N_b,Rd = χ·A·f_y / γ_M1 and verifies the unity check N_Ed / N_b,Rd ≤ 1.0.

Automatically determines:
- Buckling curve from Table 6.2 based on section type and steel grade
- Imperfection factor α from Table 6.1
- Non-dimensional slenderness λ̄ for both axes
- Reduction factor χ (minimum of both axes governs)

Returns utilization ratio, pass/fail status, governing axis, and detailed calculation steps.`,
  input_schema: {
    type: "object",
    properties: {
      n_ed_kn: {
        type: "number",
        description: "Design axial compression force [kN]"
      },
      l_cr_y_mm: {
        type: "number",
        description: "Buckling length about y-axis (strong axis) [mm]"
      },
      l_cr_z_mm: {
        type: "number",
        description: "Buckling length about z-axis (weak axis) [mm]"
      },
      section_type: {
        type: "string",
        enum: ["I_section", "hollow_circular", "hollow_rectangular", "custom"],
        description: "Type of cross-section"
      },
      steel_grade: {
        type: "string",
        enum: ["S235", "S275", "S355", "S420", "S460"],
        description: "Steel grade"
      },
      i_section: {
        type: "object",
        description: "I-section geometry (required if section_type is I_section)",
        properties: {
          h: { type: "number", description: "Total height [mm]" },
          b: { type: "number", description: "Flange width [mm]" },
          tw: { type: "number", description: "Web thickness [mm]" },
          tf: { type: "number", description: "Flange thickness [mm]" },
          r: { type: "number", description: "Root radius [mm], default 0" }
        },
        required: ["h", "b", "tw", "tf"]
      },
      hollow_circular: {
        type: "object",
        description: "CHS geometry (required if section_type is hollow_circular)",
        properties: {
          D: { type: "number", description: "Outer diameter [mm]" },
          t: { type: "number", description: "Wall thickness [mm]" }
        },
        required: ["D", "t"]
      },
      hollow_rectangular: {
        type: "object",
        description: "RHS/SHS geometry (required if section_type is hollow_rectangular)",
        properties: {
          B: { type: "number", description: "Width [mm]" },
          H: { type: "number", description: "Height [mm]" },
          t: { type: "number", description: "Wall thickness [mm]" }
        },
        required: ["B", "H", "t"]
      },
      gamma_m1: {
        type: "number",
        description: "Partial safety factor γ_M1 (default 1.0)"
      }
    },
    required: ["n_ed_kn", "l_cr_y_mm", "l_cr_z_mm", "section_type", "steel_grade"]
  }
} as const;
```

### Tool Implementation

Add to `src/agent/tools.ts`:

```typescript
import { bucklingCheckSchema } from "./tools_schema";

export const bucklingCheckTool: Tool = {
  ...bucklingCheckSchema,
  execute: async (params: BucklingCheckParams): Promise<ToolResult> => {
    const response = await fetch(`${BACKEND_URL}/eurocode/en-1993-1-1/check/buckling`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params)
    });

    if (!response.ok) {
      throw new Error(`Buckling check failed: ${response.statusText}`);
    }

    return await response.json();
  }
};

// Add to tools array
export const tools: Tool[] = [
  // ... existing tools
  bucklingCheckTool,
];
```

### Example Agent Usage

```
User: "Check if an IPE 300 column with 4m height can carry 500kN compression, steel S355"

Agent: I'll check the buckling resistance for your column.

[Calls buckling_check tool with:
  n_ed_kn: 500
  l_cr_y_mm: 4000
  l_cr_z_mm: 4000
  section_type: "I_section"
  steel_grade: "S355"
  i_section: { h: 300, b: 150, tw: 7.1, tf: 10.7, r: 15 }
]

Result: The IPE 300 column passes the buckling check with a utilization of 72%.
- Governing axis: z-z (weak axis)
- Buckling curve: b
- χ = 0.45
- N_b,Rd = 694.5 kN > N_Ed = 500 kN ✓
```

---

## Phase 7: Testing & Validation (PENDING)

### Unit Tests

Create `tests/test_buckling.py`:

```python
import pytest
from services.eurocode.en_1993_1_1_2005 import (
    calculate_chi_from_alpha,
    calculate_lambda_bar,
    calculate_N_b_Rd,
    get_buckling_curve,
    get_imperfection_factor,
    BucklingCurve,
    SectionType,
)

def test_imperfection_factors():
    assert get_imperfection_factor(BucklingCurve.A0) == 0.13
    assert get_imperfection_factor(BucklingCurve.A) == 0.21
    assert get_imperfection_factor(BucklingCurve.B) == 0.34
    assert get_imperfection_factor(BucklingCurve.C) == 0.49
    assert get_imperfection_factor(BucklingCurve.D) == 0.76

def test_chi_limit():
    # χ must always be ≤ 1.0
    result = calculate_chi_from_alpha(alpha=0.21, lambda_bar=0.1)
    assert result["chi"] <= 1.0

def test_chi_at_lambda_02():
    # At λ̄ = 0.2, χ should be close to 1.0
    result = calculate_chi_from_alpha(alpha=0.21, lambda_bar=0.2)
    assert result["chi"] > 0.99

def test_buckling_curve_rolled_i():
    # Rolled I-section, h/b > 1.2, tf ≤ 40mm, S355
    curve_y, curve_z = get_buckling_curve(
        section_type=SectionType.ROLLED_I,
        h_over_b=2.0,
        tf_mm=10.7,
        axis="y",
        steel_grade="S355"
    ), get_buckling_curve(
        section_type=SectionType.ROLLED_I,
        h_over_b=2.0,
        tf_mm=10.7,
        axis="z",
        steel_grade="S355"
    )
    assert curve_y == BucklingCurve.A
    assert curve_z == BucklingCurve.B
```

### Integration Tests

```python
def test_full_buckling_check_ipe300():
    """Verify against known IPE 300 values."""
    from services.eurocode.en_1993_1_1_2005 import SteelCheckService

    service = SteelCheckService()
    result = service.check_buckling({
        "n_ed_kn": 500,
        "l_cr_y_mm": 4000,
        "l_cr_z_mm": 4000,
        "section_type": "I_section",
        "i_section": {"h": 300, "b": 150, "tw": 7.1, "tf": 10.7, "r": 15},
        "steel_grade": "S355",
        "gamma_m1": 1.0
    })

    assert result["passed"] == True
    assert 0.7 < result["utilization"] < 0.8
    assert result["governing_axis"] == "z"
```

---

## Future: Blueprints Library PR

Once local testing is complete, migrate to blueprints library:

1. Create Formula classes following existing patterns (immutable float subclass)
2. Add proper type annotations with units (MM, MM2, MPA, N, DIMENSIONLESS)
3. Add LaTeX documentation
4. Write comprehensive tests
5. Submit PR to blueprints repository

---

## Example Workflow

```
User: "Check buckling for IPE 300, L=4m, S355, N_Ed=500kN"

Agent:
1. Calls POST /eurocode/en-1993-1-1/check/buckling with:
   {
     "n_ed_kn": 500,
     "l_cr_y_mm": 4000,
     "l_cr_z_mm": 4000,
     "section_type": "I_section",
     "i_section": {"h": 300, "b": 150, "tw": 7.1, "tf": 10.7},
     "steel_grade": "S355"
   }

2. Response:
   {
     "check_name": "Flexural Buckling Resistance",
     "clause": "6.3.1",
     "passed": true,
     "utilization": 0.72,
     "demand": 500.0,
     "capacity": 694.5,
     "governing_axis": "z",
     "details": {
       "chi_y": 0.78,
       "chi_z": 0.45,
       "lambda_bar_y": 0.52,
       "lambda_bar_z": 1.24,
       "buckling_curve_y": "a",
       "buckling_curve_z": "b"
     },
     "calculation_steps": [
       "Buckling curve y-y: a, z-z: b",
       "α_y = 0.21, α_z = 0.34",
       "ε = √(235/355) = 0.814",
       "λ_1 = 93.9ε = 76.4",
       "λ̄_y = 4000 / (125.4 × 76.4) = 0.52",
       "λ̄_z = 4000 / (33.5 × 76.4) = 1.24",
       "χ_y = 0.78, χ_z = 0.45",
       "Governing: z-axis, χ = 0.45",
       "N_b,Rd = 0.45 × 5380 × 355 / 1.0 = 694.5 kN"
     ]
   }
```
