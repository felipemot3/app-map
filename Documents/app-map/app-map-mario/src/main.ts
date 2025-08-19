import { bootstrapApplication } from '@angular/platform-browser';
// import { appConfig } from './app/app.config'; // Remova ou comente esta linha se não estiver usando app.config.ts
import { App} from './app/app'; // <-- Mude aqui: remova o ".component"
import { provideHttpClient } from '@angular/common/http';

bootstrapApplication(App, {
  providers: [
    // ... outros providers que você já tenha
    provideHttpClient( ) // <-- Adicione esta linha
  ]
}).catch((err) => console.error(err));
