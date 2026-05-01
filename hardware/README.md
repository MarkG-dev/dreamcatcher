# Dreamcatcher Hardware Design

## Blender Workflow

### Project Structure
- `blender/` - Blender project files (.blend)
- `exports/` - Exported models (STL for 3D printing, GLTF for visualization)
- `specs/` - Component dimensions and design specifications

### Workflow

1. **Design Phase** (Blender)
   - Create main shell in `blender/dreamcatcher-shell.blend`
   - Model moon carve-out for screen access
   - Add base for table mounting
   - Verify component fit with dimensions from `specs/components.md`

2. **Export Phase**
   - Export to STL for 3D printing: `exports/dreamcatcher-shell.stl`
   - Export to GLTF for app visualization: `exports/dreamcatcher-shell.gltf`

3. **Testing Phase**
   - 3D print prototype
   - Test component fit and USB-C accessibility
   - Iterate design as needed

### Key Dimensions to Keep in Mind
- Waveshare display: ~37.5mm x 50mm
- Moon cutout should provide full screen access
- Base should be wide enough for stability on bedside table
- Total thickness should be compact (target: <30mm)

### File Naming
- Blender projects: `dreamcatcher-*.blend`
- Exports: `dreamcatcher-*-[date].stl` or `dreamcatcher-*.gltf`

### Git Handling
- `.blend` files tracked in git (use Git LFS if they exceed 100MB)
- Exports (.stl, .gltf) also tracked for sharing/iteration
