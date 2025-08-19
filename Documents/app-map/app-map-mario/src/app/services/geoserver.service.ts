import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';
import { map, catchError } from 'rxjs/operators';

export interface PontoExtremo {
  id: number;
  nome: string;
  tipo: 'norte' | 'sul' | 'leste' | 'oeste';
  descricao: string;
  estado: string;
  municipio: string;
  latitude: number;
  longitude: number;
}

export interface GeoServerConfig {
  baseUrl: string;
  workspace: string;
  layerName: string;
  version: string;
}

@Injectable({
  providedIn: 'root'
} )
export class GeoserverService {
  private config: GeoServerConfig = {
    baseUrl: '/geoserver',
    workspace: 'brasil_extremos',
    layerName: 'pontos_extremos_brasil',
    version: '1.1.1'
  };

  private layerVisibility$ = new BehaviorSubject<boolean>(true);
  private layerOpacity$ = new BehaviorSubject<number>(0.8);

  constructor(private http: HttpClient ) { }

  /**
   * Retorna a URL base do serviço WMS
   */
  getWmsBaseUrl(): string {
    return `${this.config.baseUrl}/${this.config.workspace}/wms`;
  }

  /**
   * Gera URL para requisições GetMap do WMS
   */
  getWmsUrl(bbox: string = '{bbox-epsg-3857}', width: number = 256, height: number = 256): string {
    const params = new HttpParams()
      .set('SERVICE', 'WMS')
      .set('VERSION', this.config.version)
      .set('REQUEST', 'GetMap')
      .set('FORMAT', 'image/png')
      .set('TRANSPARENT', 'true')
      .set('STYLES', '')
      .set('LAYERS', `${this.config.workspace}:${this.config.layerName}`)
      .set('SRS', 'EPSG:4326')
      .set('BBOX', bbox)
      .set('WIDTH', width.toString())
      .set('HEIGHT', height.toString());

    return `${this.getWmsBaseUrl()}?${params.toString()}`;
  }

  /**
   * Obtém informações sobre uma feature através de GetFeatureInfo
   */
  getFeatureInfo(x: number, y: number, bbox: string, width: number, height: number): Observable<any> {
    const params = new HttpParams()
      .set('SERVICE', 'WMS')
      .set('VERSION', this.config.version)
      .set('REQUEST', 'GetFeatureInfo')
      .set('FORMAT', 'image/png')
      .set('TRANSPARENT', 'true')
      .set('QUERY_LAYERS', `${this.config.workspace}:${this.config.layerName}`)
      .set('STYLES', '')
      .set('LAYERS', `${this.config.workspace}:${this.config.layerName}`)
      .set('INFO_FORMAT', 'application/json')
      .set('FEATURE_COUNT', '50')
      .set('X', x.toString())
      .set('Y', y.toString())
      .set('SRS', 'EPSG:4326')
      .set('BBOX', bbox)
      .set('WIDTH', width.toString())
      .set('HEIGHT', height.toString());

    const url = `${this.getWmsBaseUrl()}?${params.toString()}`;

    return this.http.get(url ).pipe(
      map((response: any) => response.features || []),
      catchError(error => {
        console.error('Erro ao obter informações da feature:', error);
        return [];
      })
    );
  }

  /**
   * Obtém capabilities do serviço WMS
   */
  getCapabilities(): Observable<any> {
    const params = new HttpParams()
      .set('SERVICE', 'WMS')
      .set('VERSION', this.config.version)
      .set('REQUEST', 'GetCapabilities');

    const url = `${this.getWmsBaseUrl()}?${params.toString()}`;

    return this.http.get(url, { responseType: 'text' } ).pipe(
      catchError(error => {
        console.error('Erro ao obter capabilities:', error);
        throw error;
      })
    );
  }

  /**
   * Controla visibilidade da camada
   */
  setLayerVisibility(visible: boolean): void {
    this.layerVisibility$.next(visible);
  }

  getLayerVisibility(): Observable<boolean> {
    return this.layerVisibility$.asObservable();
  }

  /**
   * Controla opacidade da camada
   */
  setLayerOpacity(opacity: number): void {
    this.layerOpacity$.next(opacity);
  }

  getLayerOpacity(): Observable<number> {
    return this.layerOpacity$.asObservable();
  }

  /**
   * Dados estáticos dos pontos extremos para referência
   */
  getPontosExtremosEstaticos(): PontoExtremo[] {
    return [
      {
        id: 1,
        nome: 'Monte Roraima',
        tipo: 'norte',
        descricao: 'Ponto mais setentrional do Brasil, localizado na tríplice fronteira entre Brasil, Venezuela e Guiana',
        estado: 'RR',
        municipio: 'Uiramutã',
        latitude: 5.2717,
        longitude: -60.1389
      },
      {
        id: 2,
        nome: 'Arroio Chuí',
        tipo: 'sul',
        descricao: 'Ponto mais meridional do Brasil, na fronteira com o Uruguai',
        estado: 'RS',
        municipio: 'Chuí',
        latitude: -33.7506,
        longitude: -53.3731
      },
      {
        id: 3,
        nome: 'Ponta do Seixas',
        tipo: 'leste',
        descricao: 'Ponto mais oriental do Brasil e das Américas',
        estado: 'PB',
        municipio: 'João Pessoa',
        latitude: -7.1639,
        longitude: -34.7947
      },
      {
        id: 4,
        nome: 'Serra da Contamana',
        tipo: 'oeste',
        descricao: 'Ponto mais ocidental do Brasil, na fronteira com o Peru',
        estado: 'AC',
        municipio: 'Mâncio Lima',
        latitude: -7.5322,
        longitude: -73.9928
      }
    ];
  }

  /**
   * Calcula o centro geográfico dos pontos extremos
   */
  getCentroGeografico(): { latitude: number; longitude: number } {
    const pontos = this.getPontosExtremosEstaticos();
    const totalPontos = pontos.length;

    const somaLat = pontos.reduce((sum, ponto) => sum + ponto.latitude, 0);
    const somaLng = pontos.reduce((sum, ponto) => sum + ponto.longitude, 0);

    return {
      latitude: somaLat / totalPontos,
      longitude: somaLng / totalPontos
    };
  }

  /**
   * Calcula bounding box dos pontos extremos
   */
  getBoundingBox(): { minLng: number; maxLng: number; minLat: number; maxLat: number } {
    const pontos = this.getPontosExtremosEstaticos();

    return {
      minLng: Math.min(...pontos.map(p => p.longitude)),
      maxLng: Math.max(...pontos.map(p => p.longitude)),
      minLat: Math.min(...pontos.map(p => p.latitude)),
      maxLat: Math.max(...pontos.map(p => p.latitude))
    };
  }
}
