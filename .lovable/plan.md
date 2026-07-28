## Correção do fluxo de avaliação por QR Code

O QR e a "Prévia" já apontam para `/avaliar/{public_token}` no diálogo principal (`qr-manage-dialog.tsx`), então a página de avaliação carrega direto — sem pedir código. O que ainda causa a confusão relatada e o que falta implementar:

### Problemas confirmados
1. Em **Projetos → Detalhes** (`_authenticated/projects.$id.tsx`) o QR do card lateral aponta para `/projeto/{token}` (página pública com materiais) em vez de `/avaliar/{token}`, divergindo do diálogo "Gerenciar QR Code" — provável origem da inconsistência percebida.
2. **Não existe** o "Código da Avaliação" curto (ex.: `LAB-9F3K8X`) nem botão de copiar no diálogo de QR.
3. A tela `/avaliar` (entrada manual) hoje trata qualquer texto colado como token, então digitar um código curto leva a 404 — ela precisa resolver código curto **ou** token completo.

### Mudanças

**1. Banco de dados (migração)**
- Adicionar `projects.short_code TEXT UNIQUE` no formato `LAB-XXXXXX` (6 chars A–Z/0–9, sem ambíguos: sem `0/O/1/I`).
- Função `generate_short_code()` + trigger `BEFORE INSERT` para preencher quando nulo, com retry em colisão.
- Backfill dos projetos existentes.
- Atualizar tipos gerados (automático após migração).

**2. `src/components/qr-manage-dialog.tsx`**
- Aceitar nova prop `shortCode`.
- Nova seção "Código da Avaliação" com o código em destaque (fonte mono grande) e botão `📋 Copiar Código`.
- Rodapé do PDF/impressão passa a mostrar também o código curto abaixo do link.
- QR e "Prévia" continuam apontando para `/avaliar/{public_token}` (sem alteração de destino).

**3. `src/routes/_authenticated/projects.tsx`**
- Incluir `short_code` no `select` da listagem e passar para `<QRManageDialog shortCode=... />`.

**4. `src/routes/_authenticated/projects.$id.tsx`**
- Trocar o QR do card lateral para `/avaliar/{public_token}` (mesma URL do diálogo, garantindo QR e Prévia idênticos).
- Exibir o código curto no cabeçalho do projeto, com botão copiar.

**5. `src/routes/avaliar.tsx` (entrada manual — mantida como alternativa)**
- Reescrever o `submit`: se o texto tiver `-` (formato `LAB-XXXXXX`), consultar `projects` por `short_code`; caso contrário, aceitar token direto ou URL colada. Redirecionar a `/avaliar/{public_token}` obtido. Mostrar toast "Código não encontrado" quando não resolver.
- Atualizar o texto do label para "Cole o código curto (ex.: LAB-9F3K8X) ou o token da avaliação".

**6. Política RLS**
- `projects_public_read` já permite `SELECT` público — nenhum ajuste necessário para o lookup por `short_code`.

### Validação (Playwright)
- Escanear/abrir URL do QR (`/avaliar/{token}`) → formulário do projeto carrega direto, sem pedir código.
- Botão "Prévia" no diálogo → abre exatamente a mesma URL.
- Diálogo mostra código curto e o botão copiar funciona.
- Em `/avaliar`, colar `LAB-XXXXXX` → redireciona para a página correta.
- Em `/avaliar`, colar o token puro ou URL completa → também funciona.
- Projeto inativo/inexistente → tela "Projeto indisponível/não encontrado".

### Fora de escopo
Dashboard, Ranking, Eventos, Avaliações, layout admin — sem alterações.
