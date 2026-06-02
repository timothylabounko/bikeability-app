import { useCallback, useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import ChatPane from './ChatPane.jsx'
import { loadCityStreetNetwork } from './services/streetNetwork.js'
import './App.css'

const MAP_CENTER = [36.7783, -119.4179]
const MAP_ZOOM = 6

function buildStreetViewUrl(lat, lng) {
  return `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`
}

function buildStreetPopupContent(score, streetViewUrl) {
  const formattedScore = Number(score).toFixed(2)

  return `
    <div class="street-popup-content">
      <p class="street-popup-score">Score: ${formattedScore}</p>
      <a
        class="street-popup-link"
        href="${streetViewUrl}"
        target="_blank"
        rel="noopener noreferrer"
      >
        Open Google Street View
      </a>
    </div>
  `
}

function App() {
  const mapRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const streetLayerRef = useRef(null)

  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return

    const map = L.map(mapRef.current).setView(MAP_CENTER, MAP_ZOOM)

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 20,
    }).addTo(map)

    mapInstanceRef.current = map

    const resizeTimer = window.setTimeout(() => map.invalidateSize(), 100)

    return () => {
      window.clearTimeout(resizeTimer)
      map.remove()
      mapInstanceRef.current = null
      streetLayerRef.current = null
    }
  }, [])

  const updateStreetLayer = useCallback((geojson) => {
    const map = mapInstanceRef.current
    if (!map) return

    if (streetLayerRef.current) {
      map.removeLayer(streetLayerRef.current)
    }

    streetLayerRef.current = L.geoJSON(geojson, {
      style: (feature) => ({
        color: feature.properties.color ?? '#10e0f0',
        weight: 2.5,
        opacity: 0.9,
      }),
      onEachFeature: (feature, layer) => {
        layer.on('click', (event) => {
          const score = feature.properties.bike_safety_score ?? 0
          const { lat, lng } = event.latlng
          const streetViewUrl = buildStreetViewUrl(lat, lng)

          L.popup({ className: 'street-popup', closeButton: true })
            .setLatLng(event.latlng)
            .setContent(buildStreetPopupContent(score, streetViewUrl))
            .openOn(map)
        })

        layer.on('mouseover', () => {
          if (layer.setStyle) {
            layer.setStyle({ weight: 4 })
          }
        })

        layer.on('mouseout', () => {
          if (layer.setStyle) {
            layer.setStyle({ weight: 2.5 })
          }
        })
      },
    }).addTo(map)

    map.fitBounds(streetLayerRef.current.getBounds(), { padding: [24, 24] })
  }, [])

  const handleCityRequest = useCallback(async (cityName, options = {}) => {
    const result = await loadCityStreetNetwork(cityName, options)

    if (result.status === 'success') {
      updateStreetLayer(result.geojson)
    }

    return result
  }, [updateStreetLayer])

  return (
    <div className="page">
      <header className="site-header">
        <div className="logo-wrap">
          <img
            src="/goneon-logo.png"
            alt="GO NEON"
            className="site-logo"
          />
        </div>
      </header>

      <div className="content">
        <ChatPane onCityRequest={handleCityRequest} />

        <main className="map-section">
          <div ref={mapRef} className="map" />
          <div className="map-legend">
            <span className="map-legend-label">Bike safety</span>
            <div className="map-legend-bar" />
            <div className="map-legend-scale">
              <span>Safer</span>
              <span>Higher risk</span>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}

export default App
