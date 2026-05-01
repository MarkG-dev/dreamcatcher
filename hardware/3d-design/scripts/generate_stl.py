"""
Dreamcatcher Bedside Case - Parametric STL Generator

Generates a 3D-printable case for the ESP32-S3-Touch-LCD-1.46 device
designed to sit flat on a bedside table with a slightly oval profile.

Usage:
    python generate_stl.py

Output:
    ../exports/dreamcatcher-shell.stl
"""

import os
import cadquery as cq

# === Device dimensions (from Waveshare ESP32-S3-Touch-LCD-1.46 datasheet) ===
DEVICE_WIDTH = 42.58       # PCB diameter (longest)
DEVICE_HEIGHT = 41.53      # Display glass height
DEVICE_THICKNESS = 10.65   # Total device thickness
DISPLAY_DIAMETER = 39.36   # Outer display glass

# === Case parameters ===
CLEARANCE = 0.6            # Snug fit clearance around device
WALL = 2.5                 # Outer wall thickness
FLOOR = 3.0                # Bottom floor thickness
RIM_HEIGHT = 2.0           # How much rim sits above device top

# Outer shell - slightly oval (taller than wide)
OUTER_W = DEVICE_WIDTH + 2 * (WALL + CLEARANCE)      # ~48.4mm
OUTER_H = DEVICE_HEIGHT + 2 * (WALL + CLEARANCE) + 4 # ~52mm (slightly more oval)
OUTER_D = DEVICE_THICKNESS + FLOOR + RIM_HEIGHT      # ~15.7mm

# Inner cavity to cradle device
CAVITY_W = DEVICE_WIDTH + 2 * CLEARANCE
CAVITY_H = DEVICE_HEIGHT + 2 * CLEARANCE
CAVITY_D = DEVICE_THICKNESS + RIM_HEIGHT

# Display cutout (full circular access)
DISPLAY_CUTOUT_DIAMETER = DISPLAY_DIAMETER + 1.0  # 1mm overhang clearance

# USB-C cutout (bottom edge)
USBC_WIDTH = 10.0
USBC_HEIGHT = 4.5
USBC_Z_OFFSET = FLOOR + 1.5  # Height from base

# Microphone hole (small breathing hole on side)
MIC_DIAMETER = 2.5
MIC_Z_OFFSET = FLOOR + DEVICE_THICKNESS / 2

# Edge bevel
BEVEL = 1.5


def make_case():
    """Construct the parametric case as a single CadQuery Workplane object."""

    # Outer shell: oval prism with rounded edges
    # Use ellipse to get the oval shape
    outer = (
        cq.Workplane("XY")
        .ellipse(OUTER_W / 2, OUTER_H / 2)
        .extrude(OUTER_D)
    )

    # Inner cavity: same oval-ish profile, smaller, to cradle device
    cavity = (
        cq.Workplane("XY")
        .workplane(offset=FLOOR)
        .ellipse(CAVITY_W / 2, CAVITY_H / 2)
        .extrude(CAVITY_D + 0.1)  # +0.1 to ensure clean boolean
    )

    case = outer.cut(cavity)

    # Display cutout - full circle through the top rim
    display_cutout = (
        cq.Workplane("XY")
        .workplane(offset=FLOOR + DEVICE_THICKNESS - 0.5)
        .circle(DISPLAY_CUTOUT_DIAMETER / 2)
        .extrude(RIM_HEIGHT + 1.0)
    )
    case = case.cut(display_cutout)

    # USB-C cutout at bottom edge (along negative Y axis - "bottom" of device)
    usbc_cutout = (
        cq.Workplane("XZ")
        .workplane(offset=-OUTER_H / 2 - 1)
        .center(0, USBC_Z_OFFSET + USBC_HEIGHT / 2)
        .rect(USBC_WIDTH, USBC_HEIGHT)
        .extrude(WALL + 2)
    )
    case = case.cut(usbc_cutout)

    # Microphone hole on the right side
    mic_cutout = (
        cq.Workplane("YZ")
        .workplane(offset=OUTER_W / 2 - WALL - 0.5)
        .center(0, MIC_Z_OFFSET)
        .circle(MIC_DIAMETER / 2)
        .extrude(WALL + 2)
    )
    case = case.cut(mic_cutout)

    # Bevel the top outer edge for a softer aesthetic
    try:
        case = case.edges("|Z and >Z").chamfer(BEVEL)
    except Exception:
        # If chamfer fails on certain geometry, skip silently
        pass

    # Bevel the bottom outer edge slightly so it sits flush
    try:
        case = case.edges("|Z and <Z").chamfer(0.5)
    except Exception:
        pass

    return case


def main():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    export_dir = os.path.normpath(os.path.join(script_dir, "..", "exports"))
    os.makedirs(export_dir, exist_ok=True)
    output_path = os.path.join(export_dir, "dreamcatcher-shell.stl")

    print("Generating Dreamcatcher case...")
    print(f"  Outer:  {OUTER_W:.2f} x {OUTER_H:.2f} x {OUTER_D:.2f} mm")
    print(f"  Cavity: {CAVITY_W:.2f} x {CAVITY_H:.2f} x {CAVITY_D:.2f} mm")
    print(f"  Wall:   {WALL} mm | Floor: {FLOOR} mm")

    case = make_case()

    cq.exporters.export(case, output_path, exportType="STL", tolerance=0.05)

    size_kb = os.path.getsize(output_path) / 1024
    print(f"\nExported STL: {output_path} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
