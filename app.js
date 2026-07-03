// DS Now Client-Side Portal Logic

document.addEventListener('DOMContentLoaded', function() {
    // -------------------------------------------------------------
    // 1. STATE VARIABLES & PARSING PARAMETERS
    // -------------------------------------------------------------
    let currentStep = 1;
    const totalSteps = 4;
    let rateType = 'percentage';
    let rateValue = '7';
    let billingFreq = 'weekly';
    let agentName = '';
    let carrierPrefill = '';
    let ipAddress = 'Not Captured';

    // Parse URL params
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.has('rateType')) rateType = urlParams.get('rateType');
    if (urlParams.has('rateVal')) rateValue = urlParams.get('rateVal');
    if (urlParams.has('freq')) billingFreq = urlParams.get('freq');
    if (urlParams.has('agent')) agentName = urlParams.get('agent');
    if (urlParams.has('carrier')) carrierPrefill = urlParams.get('carrier');

    // Fetch IP address for digital audit trail
    fetch('https://api.ipify.org?format=json')
        .then(response => response.json())
        .then(data => {
            ipAddress = data.ip;
            document.getElementById('pdf-ip-address').innerText = ipAddress;
        })
        .catch(err => {
            console.warn('Unable to retrieve IP address. Using fallback.', err);
            document.getElementById('pdf-ip-address').innerText = '127.0.0.1 (VPN / Protected)';
        });

    // -------------------------------------------------------------
    // 2. DOM ELEMENTS
    // -------------------------------------------------------------
    const form = document.getElementById('agreement-form');
    const stepContents = document.querySelectorAll('.step-content');
    const stepDots = document.querySelectorAll('.step-dot');
    const stepperProgress = document.getElementById('stepper-progress');
    
    const btnPrev = document.getElementById('btn-prev');
    const btnNext = document.getElementById('btn-next');
    const btnSubmit = document.getElementById('btn-submit');
    const successScreen = document.getElementById('success-screen');
    const wizardNavigation = document.getElementById('wizard-navigation');
    const submissionLoader = document.getElementById('submission-loader');
    const downloadPkgBtn = document.getElementById('download-pkg-btn');
    const successMessage = document.getElementById('success-message');

    // Canvas Elements
    const canvas = document.getElementById('signature-canvas');
    const ctx = canvas.getContext('2d');
    const btnClearSignature = document.getElementById('clear-signature');

    // -------------------------------------------------------------
    // 3. SETTING PREFILLED TERMS & VALUES
    // -------------------------------------------------------------
    // Set Carrier Prefill Name if available
    if (carrierPrefill) {
        document.getElementById('carrierName').value = decodeURIComponent(carrierPrefill);
    }

    // Generate readable Payment Terms Text
    let paymentText = '';
    let frequencyText = '';

    if (billingFreq === 'weekly') {
        frequencyText = 'payable at every end of the week on Fridays';
    } else if (billingFreq === 'immediate') {
        frequencyText = 'billed immediately after each load delivery';
    } else if (billingFreq === 'biweekly') {
        frequencyText = 'payable bi-weekly on alternating Fridays';
    }

    if (rateType === 'percentage') {
        paymentText = `percentage-based commission rate of ${decodeURIComponent(rateValue)}% per load booked under carrier's MC, ${frequencyText}.`;
    } else {
        paymentText = `flat fee rate of $${decodeURIComponent(rateValue)} per week per truck active, ${frequencyText}.`;
    }

    // Populate displays
    const prefillNotice = document.getElementById('prefill-notice');
    const prefillTermsText = document.getElementById('prefill-terms-text');
    const agentText = document.getElementById('agent-text');
    const termsPaymentDisplay = document.getElementById('terms-payment-display');
    const pdfPaymentDisplay = document.getElementById('pdf-payment-display');

    prefillTermsText.innerText = `Booking fee: ` + (rateType === 'percentage' ? `${decodeURIComponent(rateValue)}% per load` : `$${decodeURIComponent(rateValue)} per week per truck`);
    if (agentName) {
        agentText.innerText = `Assigned Representative: ${decodeURIComponent(agentName)}`;
    }
    prefillNotice.style.display = 'block';

    termsPaymentDisplay.innerText = `Commission/Fee Rate: ${rateType === 'percentage' ? `${decodeURIComponent(rateValue)}% commission per load` : `$${decodeURIComponent(rateValue)} flat weekly fee per truck`}. (${frequencyText.charAt(0).toUpperCase() + frequencyText.slice(1)})`;
    pdfPaymentDisplay.innerText = termsPaymentDisplay.innerText;

    // Set signature date displays
    const today = new Date();
    const formattedDate = today.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    document.getElementById('signDate').value = formattedDate;
    document.getElementById('pdf-date').innerText = formattedDate;
    document.getElementById('pdf-sign-date').innerText = formattedDate;
    document.getElementById('pdf-dispatcher-date').innerText = formattedDate;

    // -------------------------------------------------------------
    // 4. STEPPER NAVIGATION
    // -------------------------------------------------------------
    function updateStepper() {
        stepContents.forEach(content => content.classList.remove('active'));
        stepDots.forEach(dot => {
            const stepNum = parseInt(dot.getAttribute('data-step'));
            dot.classList.remove('active', 'completed');
            if (stepNum === currentStep) {
                dot.classList.add('active');
            } else if (stepNum < currentStep) {
                dot.classList.add('completed');
            }
        });

        // Show current step content
        const activeContent = document.querySelector(`.step-content[data-step="${currentStep}"]`);
        if (activeContent) activeContent.classList.add('active');

        // Progress bar percentage
        const progressPercentage = ((currentStep - 1) / (totalSteps - 1)) * 100;
        stepperProgress.style.width = `${progressPercentage}%`;

        // Manage button visibility
        if (currentStep === 1) {
            btnPrev.style.visibility = 'hidden';
        } else {
            btnPrev.style.visibility = 'visible';
        }

        if (currentStep === totalSteps) {
            btnNext.style.display = 'none';
            btnSubmit.style.display = 'inline-flex';
        } else {
            btnNext.style.display = 'inline-flex';
            btnSubmit.style.display = 'none';
        }
    }

    function isStepValid() {
        if (currentStep === 1) {
            // Check Step 1 required fields
            const requiredIds = ['carrierName', 'mcNumber', 'dotNumber', 'businessAddress', 'carrierPhone', 'carrierEmail', 'ownerName', 'truckDetails'];
            let valid = true;
            requiredIds.forEach(id => {
                const el = document.getElementById(id);
                if (!el.checkValidity()) {
                    el.reportValidity();
                    valid = false;
                }
            });
            return valid;
        } else if (currentStep === 2) {
            // Check checkbox agreement
            const acceptTerms = document.getElementById('acceptTerms');
            if (!acceptTerms.checked) {
                alert('Please accept the Dispatch-Carrier Agreement Terms to proceed.');
                acceptTerms.focus();
                return false;
            }
            return true;
        } else if (currentStep === 3) {
            // Validate signature has been drawn
            if (isCanvasBlank()) {
                alert('Please draw your electronic signature to proceed.');
                return false;
            }
            return true;
        }
        return true;
    }

    btnNext.addEventListener('click', function() {
        if (isStepValid()) {
            currentStep++;
            updateStepper();
        }
    });

    btnPrev.addEventListener('click', function() {
        if (currentStep > 1) {
            currentStep--;
            updateStepper();
        }
    });

    // -------------------------------------------------------------
    // 5. ELECTRONIC SIGNATURE CANVAS DRAWING
    // -------------------------------------------------------------
    let isDrawing = false;
    let lastX = 0;
    let lastY = 0;

    // Responsive Canvas Resizing
    function resizeCanvas() {
        // Canvas width should match its parent box, height is set by CSS wrapper
        const rect = canvas.parentElement.getBoundingClientRect();
        canvas.width = rect.width;
        canvas.height = rect.height;
        ctx.strokeStyle = '#12284c'; // Brand Navy
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
    }

    // Resize on window resize or when step 3 becomes active
    window.addEventListener('resize', resizeCanvas);
    
    // Trigger resize after animations settle when entering step 3
    btnNext.addEventListener('click', function() {
        if (currentStep === 3) {
            setTimeout(resizeCanvas, 100);
        }
    });

    function getMousePos(canvasDom, touchOrMouseEvent) {
        const rect = canvasDom.getBoundingClientRect();
        let clientX = touchOrMouseEvent.clientX;
        let clientY = touchOrMouseEvent.clientY;

        // Check if TouchEvent
        if (touchOrMouseEvent.touches && touchOrMouseEvent.touches.length > 0) {
            clientX = touchOrMouseEvent.touches[0].clientX;
            clientY = touchOrMouseEvent.touches[0].clientY;
        }

        return {
            x: clientX - rect.left,
            y: clientY - rect.top
        };
    }

    function startDrawing(e) {
        isDrawing = true;
        const pos = getMousePos(canvas, e);
        lastX = pos.x;
        lastY = pos.y;
    }

    function draw(e) {
        if (!isDrawing) return;
        
        // Prevent default scrolling on mobile touch move
        if (e.cancelable) e.preventDefault();

        const pos = getMousePos(canvas, e);
        
        ctx.beginPath();
        ctx.moveTo(lastX, lastY);
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
        
        lastX = pos.x;
        lastY = pos.y;
    }

    function stopDrawing() {
        isDrawing = false;
    }

    // Mouse listeners
    canvas.addEventListener('mousedown', startDrawing);
    canvas.addEventListener('mousemove', draw);
    canvas.addEventListener('mouseup', stopDrawing);
    canvas.addEventListener('mouseout', stopDrawing);

    // Touch listeners (Mobile compatibility)
    canvas.addEventListener('touchstart', startDrawing, { passive: false });
    canvas.addEventListener('touchmove', draw, { passive: false });
    canvas.addEventListener('touchend', stopDrawing);

    btnClearSignature.addEventListener('click', function() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    });

    function isCanvasBlank() {
        // Create an empty reference canvas to compare pixel data
        const blankCanvas = document.createElement('canvas');
        blankCanvas.width = canvas.width;
        blankCanvas.height = canvas.height;
        return canvas.toDataURL() === blankCanvas.toDataURL();
    }

    // -------------------------------------------------------------
    // 6. UPLOAD ZONE HOVER & CHANGE FEEDBACK
    // -------------------------------------------------------------
    const zones = [
        { id: 'file-w9', zoneId: 'zone-w9', statusId: 'status-w9' },
        { id: 'file-mc', zoneId: 'zone-mc', statusId: 'status-mc' },
        { id: 'file-coi', zoneId: 'zone-coi', statusId: 'status-coi' },
        { id: 'file-noa', zoneId: 'zone-noa', statusId: 'status-noa' },
        { id: 'file-voided', zoneId: 'zone-voided', statusId: 'status-voided' }
    ];

    zones.forEach(zone => {
        const input = document.getElementById(zone.id);
        const wrapper = document.getElementById(zone.zoneId);
        const status = document.getElementById(zone.statusId);

        // Highlight drag over
        wrapper.addEventListener('dragover', function(e) {
            e.preventDefault();
            wrapper.style.borderColor = 'var(--accent)';
            wrapper.style.background = 'rgba(242, 101, 34, 0.04)';
        });

        wrapper.addEventListener('dragleave', function() {
            wrapper.style.borderColor = 'var(--border-color)';
            wrapper.style.background = '#f8fafc';
        });

        wrapper.addEventListener('drop', function(e) {
            e.preventDefault();
            wrapper.style.borderColor = 'var(--border-color)';
            wrapper.style.background = '#f8fafc';
            
            if (e.dataTransfer.files.length) {
                input.files = e.dataTransfer.files;
                handleFileSelect(input, status);
            }
        });

        input.addEventListener('change', function() {
            handleFileSelect(input, status);
        });
    });

    function handleFileSelect(input, statusElement) {
        if (input.files.length > 0) {
            const file = input.files[0];
            
            // Check size (10MB limit)
            const maxSize = 10 * 1024 * 1024;
            if (file.size > maxSize) {
                alert(`File size exceeds 10MB limit: ${file.name}. Please select a smaller file.`);
                input.value = '';
                statusElement.style.display = 'none';
                return;
            }

            statusElement.querySelector('.filename').innerText = file.name;
            statusElement.style.display = 'block';
        } else {
            statusElement.style.display = 'none';
        }
    }

    // Helper to read file to base64
    function getBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => resolve(reader.result);
            reader.onerror = error => reject(error);
        });
    }

    // -------------------------------------------------------------
    // 7. FINAL SUBMISSION & PDF COMPILING
    // -------------------------------------------------------------
    form.addEventListener('submit', async function(e) {
        e.preventDefault();

        // Safety check files
        const fileW9 = document.getElementById('file-w9').files[0];
        const fileMC = document.getElementById('file-mc').files[0];
        const fileCOI = document.getElementById('file-coi').files[0];
        const fileNOA = document.getElementById('file-noa').files[0];
        const fileVoided = document.getElementById('file-voided').files[0];

        if (!fileW9 || !fileMC || !fileCOI || !fileNOA || !fileVoided) {
            alert('Please select and upload all five required documents before final submission.');
            return;
        }

        // Hide all active step contents
        stepContents.forEach(content => content.classList.remove('active'));
        wizardNavigation.style.display = 'none';
        successScreen.classList.add('active');
        submissionLoader.style.display = 'block';

        try {
            // Get form values
            const carrierNameVal = document.getElementById('carrierName').value.trim();
            const carrierDbaVal = document.getElementById('carrierDba').value.trim() || 'N/A';
            const mcNumberVal = document.getElementById('mcNumber').value.trim();
            const dotNumberVal = document.getElementById('dotNumber').value.trim();
            const addressVal = document.getElementById('businessAddress').value.trim();
            const phoneVal = document.getElementById('carrierPhone').value.trim();
            const emailVal = document.getElementById('carrierEmail').value.trim();
            const ownerVal = document.getElementById('ownerName').value.trim();
            const trucksVal = document.getElementById('truckDetails').value.trim();

            // Populate PDF Template fields
            document.getElementById('pdf-carrier-name').innerText = carrierNameVal;
            document.getElementById('pdf-carrier-name-poa').innerText = carrierNameVal;
            document.getElementById('pdf-carrier-dba').innerText = carrierDbaVal;
            document.getElementById('pdf-mc-number').innerText = mcNumberVal;
            document.getElementById('pdf-dot-number').innerText = dotNumberVal;
            document.getElementById('pdf-carrier-address').innerText = addressVal;
            document.getElementById('pdf-rep-name').innerText = ownerVal;

            // Set signature image in PDF
            const signatureImg = document.getElementById('pdf-signature-img');
            signatureImg.src = canvas.toDataURL('image/png');
            signatureImg.style.display = 'block';

            // PDF Generation Options
            const pdfOptions = {
                margin: 10,
                filename: `DS_Now_Agreement_${carrierNameVal.replace(/[^a-z0-9]/gi, '_')}.pdf`,
                image: { type: 'jpeg', quality: 0.98 },
                html2canvas: { scale: 2, useCORS: true },
                jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
            };

            // Generate PDF Blob
            const pdfElement = document.getElementById('pdf-template-wrapper');
            const pdfBlob = await html2pdf().from(pdfElement).set(pdfOptions).outputPdf('blob');
            const pdfFile = new File([pdfBlob], pdfOptions.filename, { type: 'application/pdf' });

            // Prepare base64 strings of all uploads for server transmission
            const pdfBase64 = await getBase64(pdfFile);
            const w9Base64 = await getBase64(fileW9);
            const mcBase64 = await getBase64(fileMC);
            const coiBase64 = await getBase64(fileCOI);
            const noaBase64 = await getBase64(fileNOA);
            const voidedBase64 = await getBase64(fileVoided);

            // Construct payload for API serverless mail dispatch
            const payload = {
                metadata: {
                    carrierName: carrierNameVal,
                    dba: carrierDbaVal,
                    mcNumber: mcNumberVal,
                    dotNumber: dotNumberVal,
                    address: addressVal,
                    phone: phoneVal,
                    email: emailVal,
                    representative: ownerVal,
                    trucks: trucksVal,
                    rateType: rateType,
                    rateValue: decodeURIComponent(rateValue),
                    frequency: billingFreq,
                    agent: decodeURIComponent(agentName),
                    signatureDate: formattedDate,
                    ip: ipAddress
                },
                files: {
                    agreementPdf: {
                        name: pdfOptions.filename,
                        content: pdfBase64.split(',')[1] // Strip base64 metadata header
                    },
                    w9: {
                        name: fileW9.name,
                        content: w9Base64.split(',')[1]
                    },
                    mc: {
                        name: fileMC.name,
                        content: mcBase64.split(',')[1]
                    },
                    coi: {
                        name: fileCOI.name,
                        content: coiBase64.split(',')[1]
                    },
                    noa: {
                        name: fileNOA.name,
                        content: noaBase64.split(',')[1]
                    },
                    voided: {
                        name: fileVoided.name,
                        content: voidedBase64.split(',')[1]
                    }
                }
            };

            // Attempt Email Delivery via serverless API
            let emailSentSuccessfully = false;
            try {
                const response = await fetch('/api/send-agreement', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(payload)
                });

                if (response.ok) {
                    emailSentSuccessfully = true;
                } else {
                    console.error('Email API response error:', response.statusText);
                }
            } catch (apiErr) {
                console.warn('API route failed or not deployed. Proceeding to client ZIP download package.', apiErr);
            }

            // Client-side local ZIP packing using JSZip as a fail-safe / backup download
            const zip = new JSZip();
            zip.file(pdfOptions.filename, pdfBlob);
            zip.file(`W9_${fileW9.name}`, fileW9);
            zip.file(`MC_Authority_${fileMC.name}`, fileMC);
            zip.file(`COI_${fileCOI.name}`, fileCOI);
            zip.file(`NOA_${fileNOA.name}`, fileNOA);
            zip.file(`Voided_Check_${fileVoided.name}`, fileVoided);

            const zipBlob = await zip.generateAsync({ type: 'blob' });
            
            // Set up download ZIP button action
            downloadPkgBtn.onclick = function() {
                const link = document.createElement('a');
                link.href = URL.createObjectURL(zipBlob);
                link.download = `DS_Now_Onboarding_${carrierNameVal.replace(/[^a-z0-9]/gi, '_')}.zip`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
            };

            // Final screen updates
            submissionLoader.style.display = 'none';
            downloadPkgBtn.style.display = 'inline-flex';
            
            if (emailSentSuccessfully) {
                successMessage.innerHTML = `
                    <strong>Onboarding details submitted!</strong><br>
                    Your signed agreement, W9, MC Authority, COI, NOA, and Voided Check have been securely dispatched. Please check your email for a copy of your signed agreement.<br>
                    <span style="font-size: 0.85rem; display:block; margin-top: 10px;">You can also download a copy of the compiled package below for your records.</span>
                `;
            } else {
                successMessage.innerHTML = `
                    <strong>Agreement Signed!</strong><br>
                    To finalize onboarding, please download the package containing your signed agreement and uploaded files below, and email them to your DS Now representative: <strong>dispatch@dsnow.com</strong>.
                `;
            }

        } catch (err) {
            console.error('Submission Processing Error:', err);
            submissionLoader.style.display = 'none';
            successMessage.innerHTML = `
                <strong style="color: #ef4444;">Processing Error</strong><br>
                An error occurred while compiling your legal documents. Please refresh the page and try again, or contact DS Now support.
            `;
        }
    });
});
