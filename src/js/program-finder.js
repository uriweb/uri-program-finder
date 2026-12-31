( function() {
	'use strict';

	// @todo: this is probably the wrong scope for this variable
	let resultsDiv, statusDiv, xmlhttp, lasturl;
	const timers = [];
	let searchTimer; // Used to put a delay on keyup to slow down search requests
	const delay = 20; // Set the delay between cards appearing on the page (in milliseconds)
	window.addEventListener( 'load', initFinder, false );

	/**
	 * Find program finder and set it up to be awesome.
	 */
	function initFinder() {
		const el = document.getElementById( 'program-finder' );
		convertForm( el );
	}

	/**
	 * Convert the exiting non-js form to something a little slicker
	 *
	 * @param {Object} el
	 */
	function convertForm( el ) {
		let i, firstopt,
			blurs = 0;

		initResultsDiv( el );
		initStatusDiv( el );

		const els = el.querySelectorAll( '.program-finder-nojs' );
		for ( i = 0; i < els.length; i++ ) {
			els[ i ].style.display = 'none';
		}

		const form = el.querySelector( '.has-js' );
		form.style.display = 'block';

		const textSearch = form.querySelector( 'input[name="s"]' );
		if ( textSearch ) {
			textSearch.addEventListener(
				'keyup',
				function() {
					textSearchListener( this, blurs );
				},
				false
			);
			textSearch.addEventListener(
				'blur',
				function() {
					blurs++;
					textSearchListener( this, blurs );
				},
				false
			);
			textSearch.value = textSearch.value.replace( /-/g, ' ' );
			textSearch.focus();
		}

		form.addEventListener( 'keydown', function( e ) {
			const k = e.keyCode || e.which || 0;
			if ( 13 === k ) {
				e.preventDefault();
				textSearch.blur();
			}
		} );

		const selects = form.querySelectorAll( 'select' );

		for ( i = 0; i < selects.length; i++ ) {
			firstopt = selects[ i ].querySelector( 'option:first-child' );
			firstopt.textContent = '';
			firstopt.removeAttribute( 'selected' );
		}

		initTomSelect( form, selects );

		window.addEventListener( 'popstate', function() {
			window.clearTimeout( searchTimer );
			// Let the browser finish restoring form fields before updating Tom Select.
			window.setTimeout( function() {
				const query = new URLSearchParams( window.location.search );
				if ( textSearch ) {
					textSearch.value = query.get( 'terms' ) || '';
				}
				selects.forEach( function( select ) {
					const value = query.get( select.name );
					const ids = value && value !== 'all' && value !== 'any' ? value.split( ',' ) : [];
					select.tomSelectInstance.setValue( ids, true );
				} );
				loadPrograms();
			}, 0 );
		} );

		form.querySelector( '#js-form-reset' ).addEventListener(
			'click',
			function() {
				resetForm( form, textSearch, selects );
			}
		);

		loadPrograms();
	}

	/**
	 * Initiate Tom Select on all selects and bind change listener
	 *
	 * Stores the TomSelect instance on each <select> element as
	 * el.tomSelectInstance so it can be accessed later (e.g. for reset).
	 *
	 * @param {Object}   form
	 * @param {NodeList} selects
	 */
	function initTomSelect( form, selects ) {
		let i;
		for ( i = 0; i < selects.length; i++ ) {
			const ts = new TomSelect( selects[ i ], {
				width: '100%',
				onChange() {
					changeListener( form );
				},
				plugins: {
					remove_button: {
						title: 'Remove this item',
					},
				},
			} );
			selects[ i ].tomSelectInstance = ts;
		}
	}

	/**
	 * Create the status DIV
	 *
	 * @param {Object} el
	 */
	function initStatusDiv( el ) {
		statusDiv = document.createElement( 'div' );
		statusDiv.id = 'program-status';
		el.parentNode.insertBefore( statusDiv, el.nextSibling );
	}

	/**
	 * Create the results DIV
	 *
	 * @param {Object} el
	 */
	function initResultsDiv( el ) {
		resultsDiv = document.createElement( 'div' );
		resultsDiv.id = 'program-results';
		resultsDiv.className = 'cl-tiles thirds fitted reveal';
		el.parentNode.insertBefore( resultsDiv, el.nextSibling );
	}

	/**
	 * Empty the results div
	 */
	function clearResults() {
		resultsDiv.innerHTML = '';
	}

	/**
	 * Set the status div
	 *
	 * @param {string} cl
	 * @param {string} html
	 */
	function setStatus( cl, html ) {
		statusDiv.className = cl;
		statusDiv.innerHTML = html;
	}

	/**
	 * Show the loading DIV
	 */
	function showLoader() {
		setStatus( 'loading', '<span class="spinner"><span></span></span><div>Loading...</div>' );
	}

	/**
	 * Show the no results DIV
	 */
	function noResults() {
		setStatus( 'empty', 'No matches found.' );
	}

	/**
	 * Create a result row's HTML
	 *
	 * @param {Object} data
	 */
	function createResultCard( data ) {
		let i, badge,
			badgeHtml = '',
			html;

		const result = document.createElement( 'a' );
		result.setAttribute( 'class', 'cl-card' );
		result.setAttribute( 'href', data.link );
		result.setAttribute( 'data-id', data.id );

		// Do little badges first
		for ( i = 0; i < data.program_types.length; i++ ) {
			switch ( data.program_types[ i ].slug ) {
				case 'accelerated':
					badge = [ 'acc', 'Bachelor&apos;s to master&apos;s option' ];
					break;
				case 'online':
					badge = [ 'online', 'Fully online program' ];
					break;
				default:
					badge = [];
			}
			if ( badge.length ) {
				badgeHtml += '<li class="icon ' + badge[ 0 ] + '" title="' + badge[ 1 ] + '">' + badge[ 1 ] + '</li>';
			}
		}

		for ( i = 0; i < data.program_types.length; i++ ) {
			switch ( data.program_types[ i ].slug ) {
				case 'bachelors':
					badge = [ 'ba', 'Bachelor&apos;s' ];
					break;
				case 'ph-d':
					badge = [ 'phd', 'Ph.D.' ];
					break;
				case 'graduate-certificate':
					badge = [ 'cert', 'Certificate' ];
					break;
				case 'undergraduate-certificate':
					badge = [ 'ucert', 'Undergraduate Certificate' ];
					break;
				case 'masters':
					badge = [ 'ma', 'Master&apos;s' ];
					break;
				case 'professional-degree':
					badge = [ 'pro', 'Professional' ];
					break;
				case 'minor':
					badge = [ 'min', 'Minor' ];
					break;
				default:
					badge = [];
			}
			if ( badge.length ) {
				badgeHtml += '<li class="program-type ' + badge[ 0 ] + '" title="' + badge[ 1 ] + '">' + badge[ 1 ] + '</li>';
			}
		}

		html = '<div class="cl-card-container media">' + data.image + '<ul class="badges">' + badgeHtml + '</ul></div>';
		html += '<div class="cl-card-container text"><div class="cl-card-text"><h3>' + data.title + '</h3></div></div>';
		html += '<div class="cl-card-container button">Explore</div>';

		result.innerHTML = html;

		return result;
	}

	/**
	 * Listen for change events on the select menus
	 *
	 * @param {Object} form
	 */
	function changeListener( form ) {
		updateQueryString( getSelectedCategoryIds( form ) );
		loadPrograms();
	}

	/**
	 * Listen for change events on the select menus
	 *
	 * @param {Object} input
	 * @param {number} blurs
	 */
	function textSearchListener( input, blurs ) {
		window.clearTimeout( searchTimer );

		const doc = input.ownerDocument || document;

		if ( ( doc.activeElement !== input && blurs > 1 ) || '' !== input.value ) {
			searchTimer = window.setTimeout(
				function() {
					updateQueryString( { terms: input.value } );
					loadPrograms();
				},
				300
			);
		}
	}

	/**
	 * Clear the search form and load all programs
	 *
	 * @param {Object} form
	 * @param {Object} input
	 * @param {Object} selects
	 */
	function resetForm( form, input, selects ) {
		let i;

		window.clearTimeout( searchTimer );
		input.value = '';
		const query = { terms: '' };

		for ( i = 0; i < selects.length; i++ ) {
			const ts = selects[ i ].tomSelectInstance;
			if ( ts ) {
				ts.clear( true );
			} else {
				selects[ i ].selectedIndex = -1;
			}
			query[ selects[ i ].name ] = 'any';
		}

		updateQueryString( query );
		loadPrograms();
	}

	/**
	 * Add one history entry per action, even when several filters change.
	 *
	 * @param {Object} values Updated search terms or category selections.
	 */
	function updateQueryString( values ) {
		const url = new URL( window.location.href );
		Object.keys( values ).forEach( function( key ) {
			const value = String( values[ key ] );
			if ( ( url.searchParams.get( key ) || '' ) !== value ) {
				url.searchParams.set( key, value );
			}
		} );

		if ( history.pushState && url.href !== window.location.href ) {
			window.history.pushState( { path: url.href }, '', url.href );
		}
	}

	/**
	 * Get the category ids from the select menus
	 *
	 * @param {Object} form
	 * @return {Array} cats
	 */
	function getSelectedCategoryIds( form ) {
		let i;

		const cats = {};
		const selects = form.querySelectorAll( 'select' );

		for ( i = 0; i < selects.length; i++ ) {
			const ts = selects[ i ].tomSelectInstance;
			let vals;

			if ( ts ) {
				// TomSelect stores selected items as an array of value strings
				vals = ts.getValue();
				// getValue() returns '' (empty string) when nothing is selected
				vals = ( vals === '' || ( Array.isArray( vals ) && vals.length === 0 ) ) ? null : vals;
			} else {
				// Fallback: read directly from the <select> element
				const selectedOptions = Array.from( selects[ i ].selectedOptions );
				vals = selectedOptions.length > 0 ? selectedOptions.map( function( o ) {
					return o.value;
				} ) : null;
			}

			cats[ selects[ i ].name ] = ( null !== vals ) ? vals : 'all';
		}

		return cats;
	}

	/**
	 * Load programs from the REST API
	 */
	function loadPrograms() {
		const query = new URLSearchParams( window.location.search );
		if ( query.get( 'terms' ) ) {
			query.set( 's', query.get( 'terms' ) );
		}

		const params = query.toString();
		const url = URIProgramFinder.base + '/wp-json/uri-programs/v1/category' + ( params ? '?' + params : '' );

		if ( url !== lasturl ) {
			showLoader();
			lasturl = url;
			fetch( url, handleResponse );
		}
	}
	/**
	 * Make the AJAX call
	 *
	 * @param {string}   url     the URL to query
	 * @param {Function} success
	 */
	function fetch( url, success ) {
		xmlhttp = new XMLHttpRequest();
		xmlhttp.onreadystatechange = function() {
			if ( xmlhttp.readyState === XMLHttpRequest.DONE ) {
				if ( 200 === xmlhttp.status ) {
					success( xmlhttp.responseText );
				} else if ( 404 === xmlhttp.status ) {
					//console.log( 'error 404 was returned' );
					setStatus( 'error', 'There was an error retrieving results.' );
					clearResults();
				} else {
					//console.log( 'something else other than 200 or 404 was returned' );
				}
			}
		};

		xmlhttp.open( 'GET', url, true );
		xmlhttp.send();
	}

	function clearTimeouts() {
		let i;

		for ( i in timers ) {
			window.clearTimeout( timers[ i ] );
		}
	}

	/**
	 * AJAX success callback
	 * parses the response, puts the data into the results div
	 *
	 * @param {JSON} raw
	 */
	function handleResponse( raw ) {
		let existingCards, refCard, ids, i, t;

		const data = JSON.parse( raw );
		const dataL = data.length;

		clearTimeouts();

		if ( 0 === dataL ) {
			clearResults();
			noResults();
		} else {
			// Set the status
			t = ( 1 !== dataL ) ? 'programs match' : 'program matches';
			setStatus( 'results', dataL + ' ' + t + ' your search.' );

			existingCards = Array.from( document.querySelectorAll( '#program-results .cl-card' ) );

			// If there are existing cards, figure out what stays/goes
			if ( existingCards.length ) {
				ids = [];
				for ( i in data ) {
					ids.push( data[ i ].id );
				}

				// Remove existing cards that aren't in the new results
				existingCards.forEach( function( card ) {
					if ( ids.indexOf( card.dataset.id ) === -1 ) {
						card.remove();
					}
				} );

				// Loop through new result ids, check for dups, and add cards accordingly
				for ( i = 0; i < dataL; i++ ) {
					( function( arg ) {
						timers.push(
							window.setTimeout(
								function() {
									const currentCards = document.querySelectorAll( '#program-results .cl-card' );
									refCard = currentCards[ arg.i ] || null;
									if ( refCard ) {
										if ( arg.data.id !== refCard.dataset.id ) {
											refCard.insertAdjacentElement( 'beforebegin', createResultCard( arg.data ) );
										}
									} else {
										resultsDiv.appendChild( createResultCard( arg.data ) );
									}
								},
								( delay * arg.i )
							)
						);
					}( { data: data[ i ], i } ) );
				}

				// Else there's nothing in the program results, add them all
			} else {
				for ( i = 0; i < dataL; i++ ) {
					( function( arg ) {
						timers.push(
							window.setTimeout(
								function() {
									resultsDiv.appendChild( createResultCard( arg.data ) );
								},
								( delay * arg.i )
							)
						);
					}( { data: data[ i ], i } ) );
				}
			}
		}
	}
}() );
