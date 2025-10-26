document.addEventListener('DOMContentLoaded', () => {
    
    const API_URL = 'http://localhost:3000'; // URL do backend
    const syncButton = document.getElementById('syncButton');
    const tableContainer = document.getElementById('tableContainer');
    const loadingDiv = document.getElementById('loading');
    const searchInput = document.getElementById('searchInput'); // <-- NOVO

    // Função para buscar dados da API (Rota 2)
    const fetchOnts = async () => {
        showLoading(true);
        try {
            const response = await fetch(`${API_URL}/onts`);
            if (!response.ok) {
                throw new Error(`Erro HTTP: ${response.status}`);
            }
            const data = await response.json();
            renderTable(data);
        } catch (error) {
            console.error('Erro ao buscar ONTs:', error);
            tableContainer.innerHTML = '<p>Erro ao carregar dados.</p>';
        } finally {
            showLoading(false);
        }
    };

    // Função para renderizar a tabela
    const renderTable = (onts) => {
        if (onts.length === 0) {
            tableContainer.innerHTML = '<p>Nenhum dado encontrado no banco. Clique em "Sincronizar" para começar.</p>';
            return;
        }

        let tableHTML = '<table>';
        tableHTML += `
            <thead>
                <tr>
                    <th>Vendor</th>
                    <th>Slot/Port/ID</th>
                    <th>SN</th>
                    <th>State</th>
                    <th>Última Atualização</th>
                </tr>
            </thead>
            <tbody>
        `;

        for (const ont of onts) {
            const stateClass = `state-${ont.state}`;
            const fullId = `${ont.slot}/${ont.port}:${ont.ont_id}`;
            const lastSeen = new Date(ont.last_seen).toLocaleString('pt-BR');

            tableHTML += `
                <tr>
                    <td>${ont.vendor}</td>
                    <td>${fullId}</td>
                    <td>${ont.sn}</td>
                    <td class="${stateClass}">${ont.state}</td>
                    <td>${lastSeen}</td>
                </tr>
            `;
        }

        tableHTML += '</tbody></table>';
        tableContainer.innerHTML = tableHTML;
    };

    // Função para lidar com o clique no botão (Rota 1)
    const handleSync = async () => {
        if (!confirm('Isso irá ler os arquivos estáticos e atualizar o banco de dados. Deseja continuar?')) {
            return;
        }

        setSyncButtonLoading(true);
        try {
            const response = await fetch(`${API_URL}/sync`, {
                method: 'POST'
            });
            const result = await response.json();
            
            if (!response.ok) {
                throw new Error(result.error || 'Erro desconhecido na sincronização');
            }
            
            alert(`Sincronização concluída! ${result.count} registros processados.`);
            fetchOnts(); // Atualiza a tabela
            
        } catch (error) {
            console.error('Erro ao sincronizar:', error);
            alert(`Falha na sincronização: ${error.message}`);
        } finally {
            setSyncButtonLoading(false);
        }
    };

    // --- NOVA FUNÇÃO DE PESQUISA ---
    const handleSearch = () => {
        const searchTerm = searchInput.value.toLowerCase();
        const table = tableContainer.querySelector('table');
        if (!table) return;

        const rows = table.querySelectorAll('tbody tr');
        
        rows.forEach(row => {
            const rowText = row.textContent.toLowerCase();
            if (rowText.includes(searchTerm)) {
                row.style.display = ''; // Mostra a linha
            } else {
                row.style.display = 'none'; // Esconde a linha
            }
        });
    };
    // --- FIM DA NOVA FUNÇÃO ---

    const showLoading = (isLoading) => {
        loadingDiv.classList.toggle('hidden', !isLoading);
        if (isLoading) {
            tableContainer.innerHTML = '';
        }
    };

    const setSyncButtonLoading = (isLoading) => {
        syncButton.disabled = isLoading;
        syncButton.textContent = isLoading ? 'Sincronizando...' : 'Sincronizar Dados dos Arquivos';
    };

    // --- Event Listeners ---
    syncButton.addEventListener('click', handleSync);
    searchInput.addEventListener('input', handleSearch); // <-- NOVO

    // Carrega os dados iniciais ao abrir a página
    fetchOnts();
});