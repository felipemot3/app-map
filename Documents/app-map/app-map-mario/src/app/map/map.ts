import { Component, OnInit, OnDestroy, ElementRef, ViewChild, AfterViewInit } from '@angular/core';
import { Subscription } from 'rxjs';
import maplibregl from 'maplibre-gl';
import { CommonModule } from '@angular/common';
import { HttpClientModule } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { GeoserverService, PontoExtremo } from '../services/geoserver.service'; // Caminho ajustado

@Component({
selector: 'app-map',
standalone: true,
imports: [CommonModule, HttpClientModule, FormsModule], // <-- Certifique-se que FormsModule está aqui
templateUrl: './map.html',
styleUrls: ['./map.scss']
})

export class MapComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('mapContainer', { static: true }) mapContainer!: ElementRef;

  map: maplibregl.Map | undefined;
  private subscriptions: Subscription[] = [];

  // Estado do componente
  isMapLoaded = false;
  isLayerVisible = true;
  layerOpacity = 0.8;
  currentBaseMapStyle = 'https://demotiles.maplibre.org/style.json';

  // Dados dos pontos extremos
  pontosExtremos: PontoExtremo[] = [];

  // Estilos de mapa disponíveis
  availableMapStyles = [
    {
      name: 'MapLibre Demo',
      url: 'https://demotiles.maplibre.org/style.json',
      description: 'Estilo padrão do MapLibre'
    },
    {
      name: 'OpenFreeMap Liberty',
      url: 'https://tiles.openfreemap.org/styles/liberty',
      description: 'Estilo Liberty do OpenFreeMap'
    },
    {
      name: 'OpenFreeMap Positron',
      url: 'https://tiles.openfreemap.org/styles/positron',
      description: 'Estilo Positron (claro ) do OpenFreeMap'
    }
  ];

  constructor(private geoserverService: GeoserverService) {
    this.pontosExtremos = this.geoserverService.getPontosExtremosEstaticos();
  }

  ngOnInit(): void {
    this.setupSubscriptions();
  }

  ngAfterViewInit(): void {
    this.initializeMap();
  }

  ngOnDestroy(): void {
    this.subscriptions.forEach(sub => sub.unsubscribe());
    this.map?.remove();
  }

  /**
   * Configura as assinaturas dos observables do serviço
   */
  private setupSubscriptions(): void {
    // Observar mudanças na visibilidade da camada
    const visibilitySubscription = this.geoserverService.getLayerVisibility().subscribe(
      visible => {
        this.isLayerVisible = visible;
        this.updateLayerVisibility();
      }
    );

    // Observar mudanças na opacidade da camada
    const opacitySubscription = this.geoserverService.getLayerOpacity().subscribe(
      opacity => {
        this.layerOpacity = opacity;
        this.updateLayerOpacity();
      }
    );

    this.subscriptions.push(visibilitySubscription, opacitySubscription);
  }

  /**
   * Inicializa o mapa MapLibre GL JS
   */
  private initializeMap(): void {
    try {
      const centro = this.geoserverService.getCentroGeografico();

      this.map = new maplibregl.Map({
        container: this.mapContainer.nativeElement,
        style: this.currentBaseMapStyle,
        center: [centro.longitude, centro.latitude],
        zoom: 3,
        minZoom: 2,
        maxZoom: 18,
        attributionControl: { compact: true },
        logoPosition: 'bottom-left'
      });

      // Configurar eventos do mapa
      this.setupMapEvents();

    } catch (error) {
      console.error('Erro ao inicializar o mapa:', error);
    }
  }

  /**
   * Configura os eventos do mapa
   */
  private setupMapEvents(): void {
    if (!this.map) return;

    // Evento de carregamento do mapa
    this.map.on('load', () => {
      this.isMapLoaded = true;
      this.addGeoServerLayer();
      this.addReferencePointsLayer();
      this.addNavigationControls();
      this.setupInteractionHandlers();
      console.log('Mapa carregado com sucesso');
    });

    // Evento de erro
    this.map.on('error', (e) => {
      console.error('Erro no mapa:', e);
    });

    // Eventos de zoom
    this.map.on('zoomend', () => {
      const zoom = this.map?.getZoom();
      console.log('Zoom atual:', zoom);
    });

    // Eventos de movimento
    this.map.on('moveend', () => {
      const center = this.map?.getCenter();
      console.log('Centro atual:', center);
    });
  }

  /**
   * Adiciona a camada WMS do GeoServer
   */
  private addGeoServerLayer(): void {
    if (!this.map || !this.isMapLoaded) return;

    try {
      // Adicionar fonte WMS
      this.map.addSource('pontos-extremos-wms', {
        type: 'raster',
        tiles: [
          this.geoserverService.getWmsUrl()
        ],
        tileSize: 256,
        attribution: 'Dados: GeoServer | Pontos Extremos do Brasil'
      });

      // Adicionar camada WMS
      this.map.addLayer({
        id: 'pontos-extremos-layer',
        type: 'raster',
        source: 'pontos-extremos-wms',
        paint: {
          'raster-opacity': this.layerOpacity
        },
        layout: {
          'visibility': this.isLayerVisible ? 'visible' : 'none'
        }
      });

      console.log('Camada WMS adicionada com sucesso');
    } catch (error) {
      console.error('Erro ao adicionar camada WMS:', error);
    }
  }

  /**
   * Adiciona camada de pontos de referência usando GeoJSON
   */
  private addReferencePointsLayer(): void {
    if (!this.map || !this.isMapLoaded) return;

    try {
      const geoJsonData = this.createGeoJSONFromPontos();

      // Adicionar fonte GeoJSON
      this.map.addSource('pontos-referencia', {
        type: 'geojson',
        data: geoJsonData
      });

      // Adicionar camada de círculos para os pontos
      this.map.addLayer({
        id: 'pontos-referencia-circles',
        type: 'circle',
        source: 'pontos-referencia',
        paint: {
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            3, 6,
            8, 12,
            12, 18
          ],
          'circle-color': [
            'match',
            ['get', 'tipo'],
            'norte', '#28a745',
            'sul', '#dc3545',
            'leste', '#ffc107',
            'oeste', '#6f42c1',
            '#007bff'
          ],
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 2,
          'circle-opacity': 0.9
        }
      });

      // Adicionar camada de labels
      this.map.addLayer({
        id: 'pontos-referencia-labels',
        type: 'symbol',
        source: 'pontos-referencia',
        layout: {
          'text-field': ['get', 'nome'],
          'text-font': ['Open Sans Regular', 'Arial Unicode MS Regular'],
          'text-offset': [0, 2],
          'text-anchor': 'top',
          'text-size': [
            'interpolate',
            ['linear'],
            ['zoom'],
            3, 10,
            8, 14,
            12, 16
          ],
          'text-max-width': 10,
          'text-allow-overlap': false,
          'text-ignore-placement': false
        },
        paint: {
          'text-color': '#2c3e50',
          'text-halo-color': '#ffffff',
          'text-halo-width': 2,
          'text-halo-blur': 1
        }
      });

      console.log('Camadas de referência adicionadas com sucesso');
    } catch (error) {
      console.error('Erro ao adicionar camadas de referência:', error);
    }
  }

  /**
   * Cria dados GeoJSON a partir dos pontos extremos
   */
  private createGeoJSONFromPontos(): GeoJSON.FeatureCollection {
    const features: GeoJSON.Feature[] = this.pontosExtremos.map(ponto => ({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [ponto.longitude, ponto.latitude]
      },
      properties: {
        id: ponto.id,
        nome: ponto.nome,
        tipo: ponto.tipo,
        descricao: ponto.descricao,
        estado: ponto.estado,
        municipio: ponto.municipio
      }
    }));

    return {
      type: 'FeatureCollection',
      features
    };
  }

  /**
   * Adiciona controles de navegação ao mapa
   */
  private addNavigationControls(): void {
    if (!this.map) return;

    // Controle de navegação (zoom e rotação)
    this.map.addControl(new maplibregl.NavigationControl({
      visualizePitch: true
    }), 'top-right');

    // Controle de escala
    this.map.addControl(new maplibregl.ScaleControl({
      maxWidth: 100,
      unit: 'metric'
    }), 'bottom-left');

    // Controle de tela cheia
    this.map.addControl(new maplibregl.FullscreenControl(), 'top-right');

    // Controle de geolocalização
    this.map.addControl(new maplibregl.GeolocateControl({
      positionOptions: {
        enableHighAccuracy: true
      },
      trackUserLocation: true,
    }), 'top-right');
  }

  /**
   * Configura manipuladores de interação (cliques, hovers, etc.)
   */
  private setupInteractionHandlers(): void {
    if (!this.map) return;

    // Criar popup para exibir informações
    const popup = new maplibregl.Popup({
      closeButton: true,
      closeOnClick: false,
      maxWidth: '300px'
    });

    // Evento de clique nos pontos de referência
    this.map.on('click', 'pontos-referencia-circles', (e) => {
      if (e.features && e.features.length > 0) {
        const feature = e.features[0];
        const coordinates = (feature.geometry as GeoJSON.Point).coordinates.slice();
        const properties = feature.properties;

        // Garantir que o popup apareça sobre o ponto clicado
        while (Math.abs(e.lngLat.lng - coordinates[0]) > 180) {
          coordinates[0] += e.lngLat.lng > coordinates[0] ? 360 : -360;
        }

        const popupContent = this.createPopupContent(properties);

        popup
          .setLngLat(coordinates as [number, number])
          .setHTML(popupContent)
          .addTo(this.map!);
      }
    });

    // Mudar cursor quando passa sobre os pontos
    this.map.on('mouseenter', 'pontos-referencia-circles', () => {
      this.map!.getCanvas().style.cursor = 'pointer';
    });

    this.map.on('mouseleave', 'pontos-referencia-circles', () => {
      this.map!.getCanvas().style.cursor = '';
    });

    // Evento de clique na camada WMS para GetFeatureInfo
    this.map.on('click', (e) => {
      this.handleWmsClick(e);
    });
  }

  /**
   * Cria conteúdo HTML para o popup
   */
  private createPopupContent(properties: any): string {
    const tipoColors: { [key: string]: string } = {
      'norte': '#28a745',
      'sul': '#dc3545',
      'leste': '#ffc107',
      'oeste': '#6f42c1'
    };

    const color = tipoColors[properties.tipo] || '#007bff';

    return `
      <div class="popup-content">
        <div class="popup-header" style="border-left: 4px solid ${color};">
          <h3>${properties.nome}</h3>
          <span class="popup-tipo" style="background-color: ${color};">
            ${properties.tipo.toUpperCase()}
          </span>
        </div>
        <div class="popup-body">
          <p><strong>Descrição:</strong> ${properties.descricao}</p>
          <p><strong>Estado:</strong> ${properties.estado}</p>
          <p><strong>Município:</strong> ${properties.municipio}</p>
          <p><strong>Coordenadas:</strong> ${properties.latitude?.toFixed(4) || 'N/A'}, ${properties.longitude?.toFixed(4) || 'N/A'}</p>
        </div>
      </div>
    `;
  }

  /**
   * Manipula cliques na camada WMS para GetFeatureInfo
   */
  private handleWmsClick(e: maplibregl.MapMouseEvent): void {
    if (!this.map) return;

    const canvas = this.map.getCanvas();
    const rect = canvas.getBoundingClientRect();
    const x = e.point.x;
    const y = e.point.y;

    const bounds = this.map.getBounds();
    const bbox = `${bounds.getWest()},${bounds.getSouth()},${bounds.getEast()},${bounds.getNorth()}`;

    this.geoserverService.getFeatureInfo(x, y, bbox, canvas.width, canvas.height)
      .subscribe(
        features => {
          if (features.length > 0) {
            console.log('Features encontradas:', features);
            // Processar informações das features se necessário
          }
        },
        error => {
          console.error('Erro ao obter informações da feature:', error);
        }
      );
  }

  /**
   * Atualiza visibilidade da camada WMS
   */
  private updateLayerVisibility(): void {
    if (!this.map || !this.isMapLoaded) return;

    try {
      this.map.setLayoutProperty(
        'pontos-extremos-layer',
        'visibility',
        this.isLayerVisible ? 'visible' : 'none'
      );
    } catch (error) {
      console.error('Erro ao atualizar visibilidade da camada:', error);
    }
  }

  /**
   * Atualiza opacidade da camada WMS
   */
  private updateLayerOpacity(): void {
    if (!this.map || !this.isMapLoaded) return;

    try {
      this.map.setPaintProperty('pontos-extremos-layer', 'raster-opacity', this.layerOpacity);
    } catch (error) {
      console.error('Erro ao atualizar opacidade da camada:', error);
    }
  }

  // Métodos públicos para controle do mapa

  /**
   * Ajusta o zoom para mostrar todos os pontos extremos
   */
  public zoomToPontos(): void {
    if (!this.map) return;

    try {
      const bounds = new maplibregl.LngLatBounds();
      this.pontosExtremos.forEach(ponto => {
        bounds.extend([ponto.longitude, ponto.latitude]);
      });

      this.map.fitBounds(bounds, {
        padding: { top: 50, bottom: 50, left: 50, right: 50 },
        duration: 1500,
        essential: true
      });
    } catch (error) {
      console.error('Erro ao ajustar zoom:', error);
    }
  }

  /**
   * Alterna visibilidade da camada WMS
   */
  public toggleLayerVisibility(): void {
    this.geoserverService.setLayerVisibility(!this.isLayerVisible);
  }

  /**
   * Altera o estilo base do mapa
   */
  public changeBaseMap(styleUrl: string): void {
    if (!this.map) return;

    try {
      this.currentBaseMapStyle = styleUrl;
      this.map.setStyle(styleUrl);

      // Recarregar camadas após mudança de estilo
      this.map.once('styledata', () => {
        if (this.isMapLoaded) {
          this.addGeoServerLayer();
          this.addReferencePointsLayer();
        }
      });
    } catch (error) {
      console.error('Erro ao alterar estilo do mapa:', error);
    }
  }

  /**
   * Ajusta opacidade da camada WMS
   */
  public setLayerOpacity(opacity: number): void {
    if (opacity >= 0 && opacity <= 1) {
      this.geoserverService.setLayerOpacity(opacity);
    }
  }

  /**
   * Navega para um ponto específico
   */
  public flyToPonto(ponto: PontoExtremo): void {
    if (!this.map) return;

    try {
      this.map.flyTo({
        center: [ponto.longitude, ponto.latitude],
        zoom: 8,
        duration: 2000,
        essential: true
      });
    } catch (error) {
      console.error('Erro ao navegar para o ponto:', error);
    }
  }
}
