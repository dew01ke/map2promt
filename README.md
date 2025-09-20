# Google Maps Data Extractor

A TypeScript/Node.js tool for extracting points from Google My Maps and processing them with custom prompts.

## Features

- **Extract map data**: Get all points with names, descriptions, and layer information from Google My Maps
- **Template processing**: Replace `{layer_name}` variables in prompts with actual map data
- **Coordinate support**: Optionally include coordinates for precise location identification
- **Multiple output formats**: JSON for data, TXT for processed prompts

## Installation

```bash
npm install
npm run build
```

## Usage

### Using exporter.sh
```bash
./exporter.sh
```

The `exporter.sh` script provides a convenient way to run the extraction with pre-configured settings:

- **Pre-configured map URL**: Already set to a specific Google My Map
- **Pre-written prompt**: Contains a travel planning prompt with template variables
- **Automatic processing**: Runs extraction and template processing in one command
- **Ready-to-use output**: Creates `processed_prompt.txt` with travel itinerary prompt

**What exporter.sh does:**
1. Extracts all points from the configured Google My Map
2. Processes the travel planning prompt with actual map data
3. Replaces `{Предложения и идеи}` with tourist attractions list
4. Replaces `{Покушать}` with restaurants list
5. Saves the final prompt to `processed_prompt.txt`

**Customizing exporter.sh:**
Edit the script to change:
- `MAP_URL` - Your Google My Map URL
- `PROMPT_TEXT` - Your custom prompt with `{layer_name}` variables

## Template System

Use `{layer_name}` variables in your prompts. They will be replaced with numbered lists of points from the corresponding map layers.

**Example:**
```
Plan a trip using these attractions: {Tourist Spots}
And visit these restaurants: {Restaurants}
```

**Becomes:**
```
Plan a trip using these attractions: 
1. Tokyo Tower (35.6586, 139.7454)
2. Senso-ji Temple (35.7148, 139.7967)
...

And visit these restaurants:
1. Sushi Jiro (35.6762, 139.7193)
2. Ramen Ichiran (35.7124, 139.7751)
...
```

## Configuration

Edit `src/index.ts` to configure options:

```typescript
const WITH_COORDINATES = true;  // Include coordinates in output
const WITH_COORDINATES = false; // Names only
```

## Output Files

- `map_points.json` - Raw extracted map data
- `processed_prompt.txt` - Template-processed prompt (when using prompt parameter)

## Requirements

- **Public maps only**: The Google My Map must be publicly accessible
- **Valid map URL**: Must contain `mid=...` parameter

## Example

```bash
# Extract and process with template
./exporter.sh

# Output: processed_prompt.txt with your travel planning prompt
# containing actual place names and coordinates
```

**Example output in processed_prompt.txt:**
```
Для планирования используй места следующие места:
1. Фудзияма (35.3606255, 138.7273634)
2. The Making of Harry Potter - Warner Bros. Studio Tour Tokyo (35.745183, 139.6460909)
3. Аокигахара (35.4752183, 138.6405014)
...

И обязательно запланируй места с ресторанами
1. cafe capyba (35.7199925, 139.8143766)
2. Ichiran Ramen (35.7124005, 139.7751387)
3. Fukunoya (35.7344763, 139.7380689)
...
```

That's it! Simple extraction and intelligent prompt processing for Google My Maps data.