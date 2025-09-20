import axios from 'axios';
import * as xml2js from 'xml2js';
import * as fs from 'fs';
import * as path from 'path';
import AdmZip from 'adm-zip';

const WITH_COORDINATES = false;

interface MapPoint {
  name: string;
  description?: string;
  layer?: string;
  coordinates: {
    latitude: number;
    longitude: number;
  };
}

class GoogleMapsExtractor {
  private extractMapId(url: string): string | null {
    const match = url.match(/mid=([a-zA-Z0-9_-]+)/);
    return match ? match[1] : null;
  }

  private async downloadKML(mapId: string): Promise<string> {
    const kmlUrls = [
      `https://www.google.com/maps/d/kml?mid=${mapId}&usp=sharing`,
      `https://www.google.com/maps/d/kml?mid=${mapId}`,
      `https://www.google.com/maps/d/u/0/kml?mid=${mapId}`
    ];
    
    const headers = {
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'application/vnd.google-earth.kml+xml, application/xml, text/xml, */*',
      'Referer': 'https://www.google.com/maps/'
    };

    for (let i = 0; i < kmlUrls.length; i++) {
      const kmlUrl = kmlUrls[i];
      
      try {
        const response = await axios.get(kmlUrl, { 
          headers,
          responseType: 'arraybuffer',
          timeout: 15000
        });

        if (response.data && response.data.length > 0) {
          const firstBytes = response.data.slice(0, 4);
          const isZip = firstBytes[0] === 0x50 && firstBytes[1] === 0x4B;
          
          if (isZip) {
            try {
              const zip = new AdmZip(response.data);
              const entries = zip.getEntries();
              
              for (const entry of entries) {
                if (entry.entryName.endsWith('.kml')) {
                  const kmlContent = entry.getData().toString('utf-8');
                  if (kmlContent.includes('<kml') || kmlContent.includes('<?xml')) {
                    return kmlContent;
                  }
                }
              }
            } catch {}
          }
          
          const content = response.data.toString('utf-8');
          if (content.includes('<kml') || content.includes('<?xml')) {
            return content;
          }
        }
      } catch {}
    }

    throw new Error('Failed to retrieve KML data. Please check if the map is publicly accessible.');
  }

  private async parseKML(kmlData: string): Promise<MapPoint[]> {
    const parser = new xml2js.Parser();
    const points: MapPoint[] = [];

    try {
      const result = await parser.parseStringPromise(kmlData);
      
      const folders = result?.kml?.Document?.[0]?.Folder || [];
      const placemarks = result?.kml?.Document?.[0]?.Placemark || [];
      
      const extractFromPlacemarks = (placemarks: any[], layerName?: string) => {
        placemarks.forEach((placemark: any) => {
          if (placemark.Point && placemark.Point[0].coordinates) {
            const coords = placemark.Point[0].coordinates[0].trim().split(',');
            const longitude = parseFloat(coords[0]);
            const latitude = parseFloat(coords[1]);
            
            let name = 'Untitled';
            if (placemark.name && placemark.name[0]) {
              name = placemark.name[0].replace(/<[^>]*>/g, '').trim();
            }
            
            let description = '';
            if (placemark.description && placemark.description[0]) {
              description = placemark.description[0].replace(/<[^>]*>/g, '').trim();
            }
            
            if (this.isValidCoordinate(latitude, longitude)) {
              points.push({
                name: name || `Point ${points.length + 1}`,
                description: description,
                layer: layerName,
                coordinates: { latitude, longitude }
              });
            }
          }
        });
      };

      extractFromPlacemarks(placemarks);

      folders.forEach((folder: any) => {
        if (folder.Placemark) {
          let layerName = 'Untitled Layer';
          if (folder.name && folder.name[0]) {
            layerName = folder.name[0].toString().trim();
          }
          
          extractFromPlacemarks(folder.Placemark, layerName);
        }
      });

      return points;
    } catch (error) {
      throw new Error(`KML parsing error: ${error}`);
    }
  }

  private isValidCoordinate(lat: number, lng: number): boolean {
    return !isNaN(lat) && !isNaN(lng) && 
           lat >= -90 && lat <= 90 && 
           lng >= -180 && lng <= 180 &&
           !(lat === 0 && lng === -128);
  }

  public async extractPoints(mapUrl: string): Promise<MapPoint[]> {
    const mapId = this.extractMapId(mapUrl);
    
    if (!mapId) {
      throw new Error('Failed to extract map ID from URL');
    }
    
    try {
      const kmlData = await this.downloadKML(mapId);

      return await this.parseKML(kmlData);
    } catch (error) {
      throw new Error(`Data extraction error: ${error}`);
    }
  }

  public saveToJSON(points: MapPoint[], filename: string = 'map_points.json'): void {
    const outputPath = path.resolve(filename);
    fs.writeFileSync(outputPath, JSON.stringify(points, null, 2), 'utf8');
    console.log(`Data saved to: ${outputPath}`);
  }

  public printSummary(points: MapPoint[]): void {
    console.log(`Extracted points: ${points.length}`);
    
    const layerStats = new Map<string, number>();
    points.forEach(point => {
      const layer = point.layer || 'Main Layer';
      layerStats.set(layer, (layerStats.get(layer) || 0) + 1);
    });

    if (layerStats.size > 1) {
      console.log('Layer distribution:');
      for (const [layer, count] of layerStats.entries()) {
        console.log(`   ${layer}: ${count} points`);
      }
    }
    console.log('');
  }

  public async processPrompt(points: MapPoint[], promptText: string): Promise<void> {
    const dataSummary: {
      totalPoints: number;
      layers: { [key: string]: Array<{ name: string; coordinates: string; description: string }> };
      pointsList: Array<{ name: string; layer: string; coordinates: string; description: string }>;
    } = {
      totalPoints: points.length,
      layers: {},
      pointsList: points.map(point => ({
        name: point.name,
        layer: point.layer || 'Main Layer',
        coordinates: `${point.coordinates.latitude}, ${point.coordinates.longitude}`,
        description: point.description || ''
      }))
    };

    points.forEach(point => {
      const layer = point.layer || 'Main Layer';
      if (!dataSummary.layers[layer]) {
        dataSummary.layers[layer] = [];
      }
      dataSummary.layers[layer].push({
        name: point.name,
        coordinates: `${point.coordinates.latitude}, ${point.coordinates.longitude}`,
        description: point.description || ''
      });
    });

    let processedPrompt = promptText;
    
    const variablePattern = /\{([^}]+)\}/g;
    const matches = promptText.match(variablePattern);
    
    if (matches) {
      for (const match of matches) {
        const variableName = match.slice(1, -1).trim();
        
        if (dataSummary.layers[variableName]) {
          const layerPoints = dataSummary.layers[variableName];
          const formattedPoints = layerPoints.map((point, index) => {
            let pointText = `${index + 1}. ${point.name}`;
            
            if (WITH_COORDINATES) {
              pointText += ` (${point.coordinates})`;
            }
            
            if (point.description) {
              pointText += ` - ${point.description}`;
            }
            
            return pointText;
          }).join('\n');
          
          processedPrompt = processedPrompt.replace(match, formattedPoints);
        }
      }
    }
    
    const promptOutputPath = path.resolve('processed_prompt.txt');
    fs.writeFileSync(promptOutputPath, processedPrompt, 'utf8');
    console.log(`Processed prompt saved to: ${promptOutputPath}`);
  }
}

async function main() {
  const args = process.argv.slice(2);
  const mapUrl = args[0];
  const promptText = args[1];
  const extractor = new GoogleMapsExtractor();

  try {
    const points = await extractor.extractPoints(mapUrl);
    
    if (points.length === 0) {
      console.log('No points found on the map');
      process.exit(1);
    }
    
    extractor.printSummary(points);
    extractor.saveToJSON(points);
    
    if (promptText && promptText.trim()) {
      await extractor.processPrompt(points, promptText.trim());
    }
    
    console.log('Extraction completed successfully!');
    
  } catch (error: any) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  main().catch(console.error);
}

export { GoogleMapsExtractor, MapPoint };