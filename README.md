# Ponte Defensorial 0.4.5

A ferramenta ajuda profissionais das Defensorias a localizar contatos públicos e preparar mensagens de cooperação criminal. Funciona sem instalação, conta, servidor de aplicação ou dependências de produção.

## Abrir e testar

Abra `site/index.html` no navegador. Selecione Espírito Santo e alterne entre informações do processo e execução penal para ver a mudança de destinatário. Em Pernambuco, confira a indicação da capital e marque os destinatários pertinentes. Abra ou copie o modelo e substitua os trechos entre colchetes no seu e-mail institucional. Visite Diretório ou Sobre e use o botão de retorno.

## Arquivos

- `contatos-publicos.json` reúne 76 caixas funcionais nas 27 UFs. São 32 endereços selecionáveis em 18 UFs, 14 para consulta e 30 de peticionamento integrado. Cada registro de órgão indica a fonte, a finalidade e os limites documentados. O procedimento de peticionamento integrado usa o diretório público do CONDEGE como fonte padrão e admite fonte estadual específica.
- `modelos.json` contém seis textos genéricos. Cada modelo inclui espaços entre colchetes para preencher no serviço de e-mail.
- `correcoes.json` guarda a configuração do canal de correções. Depois de criar e verificar a caixa própria, o mantenedor preenche `email` e define `active` como `true`. O link usa um modelo fixo com UF, órgão e fonte pública.
- `src/` contém o HTML, o CSS, o JavaScript e a configuração de cabeçalhos. Após editar, execute `python build.py` para atualizar o HTML único e os cabeçalhos com hashes CSP em `site/`. O build usa a biblioteca padrão do Python 3.10 ou superior.
- `test.cjs` exercita a aplicação em Chromium com Playwright para Node. Com Playwright e Chromium disponíveis, execute `node test.cjs`. Para usar um Chrome instalado, defina `CHROMIUM_PATH` com o caminho do executável. A suíte entrega a página em memória, bloqueia tráfego externo e usa dados fictícios.

## Critérios do diretório

Cada endereço deve pertencer a um órgão ou serviço e ter uma fonte pública independente do material de trabalho. O Diretório permite buscar por UF, órgão e endereço. Expanda uma UF para ler a abrangência, os limites e a fonte. A caixa da Comissão Criminal do CONDEGE é uma referência nacional na página Sobre e fica fora da contagem estadual.

O gerador abre com o pedido de cópia de autos ou de peças. A minuta permite pedir o processo integral ou apenas o documento necessário. Nos destinos com canal de orientação e sem unidade indicada para cópias, há um atalho para pedir o contato do órgão responsável.

No gerador, `purposes` identifica as finalidades elegíveis e `recommend` indica onde há correspondência inequívoca. Uma lista vazia de finalidades mantém o endereço disponível para consulta, inclusive quando a única fonte é um edital, recesso ou comunicação de comitê. O peticionamento integrado fica em seção própria em cada UF. Quando há um único destinatário indicado, ele já vem marcado. Com vários destinatários elegíveis, apenas uma recomendação inequívoca pode vir marcada. O controle “Outros e-mails” expande os contatos na própria coluna de destinatários. Quando não há contato indicado, o gerador aponta para o site oficial da Defensoria. A mudança de UF ou de finalidade recalcula os destinatários.

Pernambuco usa o diretório da capital. Minas Gerais distingue a primeira instância da urgência em segunda instância na capital. A referência de Mato Grosso trata de impedimento à soltura em hipótese prevista na norma. O peticionamento integrado tem procedimento próprio e aparece apenas como referência de consulta.

Data da revisão de fontes: 26/11/2026. A pesquisa é documental. Funcionamento das caixas e recebimento de casos dependem de confirmação institucional.

## Minutas e privacidade

O site exibe modelos em branco. A área do caso é preenchida exclusivamente no cliente de e-mail. Os atalhos usam apenas o texto fixo e os destinatários públicos selecionados. A UF e a seleção ficam na memória da página e são descartadas ao limpar, sair ou recarregar. A área de transferência é utilizada quando o profissional aciona a cópia.

Os endereços gerais ou exclusivos para documentação aparecem em orientações separadas. Podem ajudar a localizar a unidade, mas não entram no campo Para. As fontes e os limites constam do próprio diretório.

## Manutenção

Para hospedar no Cloudflare Pages, use a pasta de saída `site` na raiz do repositório. Os arquivos distribuídos já estão compilados. Após uma alteração nas fontes, execute `python build.py` e inclua `site/` na revisão. A página solicita `noindex`. A licença do código é MIT.

O desenho conserva a ponte, o papel claro, o verde e a tipografia do protótipo. As referências de interação e acessibilidade são [Frontend Design](https://github.com/anthropics/skills/tree/main/skills/frontend-design), [UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) e [Web Interface Guidelines](https://vercel.com/design/guidelines).
