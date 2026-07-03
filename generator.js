// DS Now Link Generator Logic

document.getElementById('generator-form').addEventListener('submit', function(e) {
    e.preventDefault();

    const agentName = encodeURIComponent(document.getElementById('agentName').value.trim());
    const carrierPrefill = encodeURIComponent(document.getElementById('carrierPrefill').value.trim());
    const rateType = document.getElementById('rateType').value;
    const rateValue = encodeURIComponent(document.getElementById('rateValue').value.trim());
    const billingFrequency = document.getElementById('billingFrequency').value;

    // Get base URL of current hosting environment (pointing to index.html)
    let baseUrl = window.location.href;
    if (baseUrl.includes('generator.html')) {
        baseUrl = baseUrl.replace('generator.html', 'index.html');
    } else {
        // Fallback for directory routing
        if (baseUrl.endsWith('/')) {
            baseUrl += 'index.html';
        } else {
            const lastSlash = baseUrl.lastIndexOf('/');
            baseUrl = baseUrl.substring(0, lastSlash + 1) + 'index.html';
        }
    }

    // Build query params
    let params = `?agent=${agentName}&rateType=${rateType}&rateVal=${rateValue}&freq=${billingFrequency}`;
    if (carrierPrefill) {
        params += `&carrier=${carrierPrefill}`;
    }

    const generatedUrl = baseUrl + params;

    // Show result
    const resultBox = document.getElementById('resultBox');
    const generatedUrlInput = document.getElementById('generatedUrl');
    
    generatedUrlInput.value = generatedUrl;
    resultBox.classList.add('visible');
    
    // Scroll result box into view
    resultBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});

// Copy to Clipboard action
document.getElementById('copyBtn').addEventListener('click', function() {
    const generatedUrlInput = document.getElementById('generatedUrl');
    generatedUrlInput.select();
    generatedUrlInput.setSelectionRange(0, 99999); // For mobile devices

    navigator.clipboard.writeText(generatedUrlInput.value)
        .then(() => {
            const successMsg = document.getElementById('copySuccess');
            successMsg.style.display = 'block';
            setTimeout(() => {
                successMsg.style.display = 'none';
            }, 3000);
        })
        .catch(err => {
            console.error('Could not copy text: ', err);
            // Fallback copy execution
            try {
                document.execCommand('copy');
                const successMsg = document.getElementById('copySuccess');
                successMsg.style.display = 'block';
                setTimeout(() => {
                    successMsg.style.display = 'none';
                }, 3000);
            } catch (e) {
                alert('Failed to copy. Please manually select the URL and copy it.');
            }
        });
});
