// GlobeTrotter Charts Module (Chart.js)

class TripCharts {
  constructor() {
    this.categoryChart = null;
    this.stopsChart = null;
    this.adminCityChart = null;
    this.adminCategoryChart = null;
  }

  renderBudgetCharts(budgetData) {
    const { categories, stops_breakdown } = budgetData;

    // 1. Category Doughnut Chart
    const catCanvas = document.getElementById('budget-category-chart');
    if (catCanvas) {
      if (this.categoryChart) {
        this.categoryChart.destroy();
      }

      const labels = ['Transport', 'Accommodation', 'Activities', 'Meals & Dining', 'Miscellaneous'];
      const data = [
        categories.transport || 0,
        categories.stay || 0,
        categories.activities || 0,
        categories.meals || 0,
        categories.misc || 0
      ];
      const colors = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#64748b'];

      this.categoryChart = new Chart(catCanvas, {
        type: 'doughnut',
        data: {
          labels,
          datasets: [{
            data,
            backgroundColor: colors,
            borderWidth: 2,
            borderColor: '#ffffff',
            hoverOffset: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                boxWidth: 12,
                padding: 14,
                font: {
                  family: 'Plus Jakarta Sans',
                  size: 11
                }
              }
            },
            tooltip: {
              callbacks: {
                label: function(context) {
                  return ` ${context.label}: $${context.parsed.toLocaleString()}`;
                }
              }
            }
          },
          cutout: '70%'
        }
      });
    }

    // 2. Stop Spending Bar Chart
    const stopsCanvas = document.getElementById('budget-stops-chart');
    if (stopsCanvas && stops_breakdown && stops_breakdown.length > 0) {
      if (this.stopsChart) {
        this.stopsChart.destroy();
      }

      const stopLabels = stops_breakdown.map(s => s.city_name);
      const stopTotals = stops_breakdown.map(s => s.stop_total || 0);

      this.stopsChart = new Chart(stopsCanvas, {
        type: 'bar',
        data: {
          labels: stopLabels,
          datasets: [{
            label: 'Estimated Stop Spend ($)',
            data: stopTotals,
            backgroundColor: '#3b82f6',
            borderRadius: 6,
            maxBarThickness: 40
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: {
              beginAtZero: true,
              ticks: {
                callback: value => `$${value}`
              },
              grid: {
                color: '#f1f5f9'
              }
            },
            x: {
              grid: {
                display: false
              }
            }
          },
          plugins: {
            legend: {
              display: false
            }
          }
        }
      });
    }
  }

  renderAdminCharts(stats) {
    // 1. Top Cities Bar Chart
    const cityCanvas = document.getElementById('admin-cities-chart');
    if (cityCanvas && stats.top_cities) {
      if (this.adminCityChart) this.adminCityChart.destroy();

      this.adminCityChart = new Chart(cityCanvas, {
        type: 'bar',
        data: {
          labels: stats.top_cities.map(c => c.name),
          datasets: [{
            label: 'Trips Featuring City',
            data: stats.top_cities.map(c => c.stop_count),
            backgroundColor: '#2563eb',
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          indexAxis: 'y',
          scales: {
            x: {
              beginAtZero: true,
              ticks: { stepSize: 1 }
            }
          },
          plugins: {
            legend: { display: false }
          }
        }
      });
    }

    // 2. Activity Categories Pie Chart
    const catCanvas = document.getElementById('admin-categories-chart');
    if (catCanvas && stats.categories_breakdown) {
      if (this.adminCategoryChart) this.adminCategoryChart.destroy();

      this.adminCategoryChart = new Chart(catCanvas, {
        type: 'pie',
        data: {
          labels: stats.categories_breakdown.map(c => c.category),
          datasets: [{
            data: stats.categories_breakdown.map(c => c.count),
            backgroundColor: ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4']
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'right',
              labels: { boxWidth: 12, font: { size: 11 } }
            }
          }
        }
      });
    }
  }
}

window.TripCharts = TripCharts;
