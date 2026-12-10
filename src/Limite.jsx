// ═══════════════════════════════════════════════════════════════════════════
// Limite.jsx — QUE UN PANEL ROTO NO APAGUE LA APP ENTERA
// ═══════════════════════════════════════════════════════════════════════════
// LO QUE PASÓ EL 10/12/2026
// Manu tocó "Reevaluaciones periódicas" y vio "Error al cargar la aplicación".
// La causa era chica: mi panel leía `veredicto.detalle` y esa función devuelve
// `criterios`. Un nombre equivocado.
//
// Pero la consecuencia no fue chica: se cayó TODO. La clínica, el gimnasio,
// la agenda, los cobros. Hay un límite de errores en main.jsx, pero está en la
// raíz del árbol: atrapa el error, sí, y reemplaza la aplicación completa por
// una pantalla roja.
//
// EL PRINCIPIO
// El tamaño de lo que se rompe tiene que ser proporcional al tamaño del error.
// Un panel que falla muestra que ese panel falló, y lo de al lado sigue
// funcionando. Manu está atendiendo pacientes: perder un panel es una molestia,
// perder la app es no poder cobrar.
//
// Y el cartel dice QUÉ panel y QUÉ pasó, no "algo salió mal": esa frase me
// obligaría a pedirle que abra la consola del navegador para saber dónde
// mirar.
import React from 'react';

export class Limite extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }

  static getDerivedStateFromError(error) { return { error }; }

  componentDidCatch(error, info) {
    // Queda en la consola con el nombre del panel adelante, para poder
    // encontrarlo sin adivinar cuál de todos fue.
    console.error(`[panel: ${this.props.nombre || 'sin nombre'}]`, error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;

    const msg = this.state.error?.message || String(this.state.error);
    return (
      <div style={{
        background: '#FEF2F2', border: '1px solid #FCA5A5', borderLeft: '3px solid #B91C1C',
        borderRadius: 8, padding: '11px 13px', marginBottom: 12,
      }}>
        <div style={{ fontSize: 11, fontWeight: 800, color: '#991B1B', marginBottom: 3 }}>
          No se pudo mostrar: {this.props.nombre || 'este panel'}
        </div>
        <div style={{ fontSize: 10, color: '#991B1B', lineHeight: 1.5 }}>
          El resto de la pantalla sigue andando. {this.props.quePasa || ''}
        </div>
        <div style={{ fontSize: 9, color: '#B91C1C', marginTop: 5, fontFamily: 'monospace', wordBreak: 'break-word' }}>
          {msg}
        </div>
        <div
          onClick={() => this.setState({ error: null })}
          style={{ cursor: 'pointer', display: 'inline-block', marginTop: 7, padding: '4px 10px',
                   borderRadius: 6, border: '1px solid #FCA5A5', fontSize: 10, color: '#991B1B' }}>
          Reintentar
        </div>
      </div>
    );
  }
}

