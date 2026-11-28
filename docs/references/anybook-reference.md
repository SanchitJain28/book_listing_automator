<main style="padding-top: 2rem;">
                        <div class="container">
                <form action="advancedsearch.php" method="GET" class="advanced-search-form" id="advancedsearchForm" autocomplete="off">
                    <div class="mb-3">
        <label class="form-label">Search Mode</label>
        <div class="d-flex flex-wrap gap-3">
            <div class="form-check">
                <input class="form-check-input" type="radio" name="search_mode" id="search_mode_smart" value="smart" checked="">
                <label class="form-check-label" for="search_mode_smart">Smart</label>
            </div>
            <div class="form-check">
                <input class="form-check-input" type="radio" name="search_mode" id="search_mode_advanced" value="advanced">
                <label class="form-check-label" for="search_mode_advanced">Complete</label>
            </div>
            <div class="form-check">
                <input class="form-check-input" type="radio" name="search_mode" id="search_mode_exact" value="exact">
                <label class="form-check-label" for="search_mode_exact">Exact</label>
            </div>
        </div>
    </div>
    <div class="mb-3">
        <label for="author" class="form-label" style="font-weight: bold;">Author <span style="font-size: 0.7em;">*wildcard friendly</span></label>
        <input type="text" class="form-control " id="author" name="author" placeholder="Enter author name" value="">
    </div>
    <div class="mb-3">
        <label for="title" class="form-label" style="font-weight: bold;">Title <span style="font-size: 0.7em;">*wildcard friendly</span></label>
        <input type="text" class="form-control " id="title" name="title" placeholder="Enter book title" value="" spellcheck="true" autocomplete="off">
        <div id="title-suggestions" class="spellcheck-suggestions" style="display: none;"></div>
    </div>
    <div class="mb-3">
        <label for="publisher" class="form-label" style="font-weight: bold;">Publisher <span style="font-size: 0.7em; font-weight: normal;">*wildcard friendly</span></label>
        <input type="text" class="form-control " id="publisher" name="publisher" placeholder="Enter publisher" value="">
    </div>
                    <div class="mb-3">
                        <label for="isbn" class="form-label" style="font-weight: bold;">ISBN</label>
                        <input type="text" class="form-control" id="isbn" name="isbn" placeholder="Enter ISBN (10 or 13 digits)" value="9780312234706">
                    </div>
                    <div class="mb-3">
                        <label for="keywords" class="form-label" style="font-weight: bold;">Keywords</label>
                        <input type="text" class="form-control" id="keywords" name="keywords" placeholder="Enter a book number (e.g. 12345) or descriptive keywords (e.g. paperback, ex-library)" value="">
                    </div>
                    <div class="mb-3">
                        <label for="category" class="form-label" style="font-weight: bold;">Catalogue</label>
                        <select class="form-select" id="category" name="category">
                            <option value="">Choose a Category</option>
                                                            <option value="Agriculture">
                                    Agriculture                                </option>
                                                            <option value="America">
                                    America                                </option>
                                                            <option value="Anthropology">
                                    Anthropology                                </option>
                                                            <option value="Antiques &amp; Collectibles">
                                    Antiques &amp; Collectibles                                </option>
                                                            <option value="Archaeology">
                                    Archaeology                                </option>
                                                            <option value="Architecture">
                                    Architecture                                </option>
                                                            <option value="Art">
                                    Art                                </option>
                                                            <option value="Asia">
                                    Asia                                </option>
                                                            <option value="Astronomy &amp; Cosmology">
                                    Astronomy &amp; Cosmology                                </option>
                                                            <option value="Autobiography">
                                    Autobiography                                </option>
                                                            <option value="Aviation">
                                    Aviation                                </option>
                                                            <option value="Biography">
                                    Biography                                </option>
                                                            <option value="Biology">
                                    Biology                                </option>
                                                            <option value="Botany">
                                    Botany                                </option>
                                                            <option value="Business">
                                    Business                                </option>
                                                            <option value="Cartography">
                                    Cartography                                </option>
                                                            <option value="Chemistry">
                                    Chemistry                                </option>
                                                            <option value="Classics">
                                    Classics                                </option>
                                                            <option value="Computing">
                                    Computing                                </option>
                                                            <option value="Cookery">
                                    Cookery                                </option>
                                                            <option value="Counselling">
                                    Counselling                                </option>
                                                            <option value="Crafts &amp; Hobbies">
                                    Crafts &amp; Hobbies                                </option>
                                                            <option value="Criminology">
                                    Criminology                                </option>
                                                            <option value="Dictionaries &amp; Reference">
                                    Dictionaries &amp; Reference                                </option>
                                                            <option value="Ecology">
                                    Ecology                                </option>
                                                            <option value="Economics">
                                    Economics                                </option>
                                                            <option value="Education">
                                    Education                                </option>
                                                            <option value="Engineering">
                                    Engineering                                </option>
                                                            <option value="English Literature">
                                    English Literature                                </option>
                                                            <option value="Entertainment &amp; Film">
                                    Entertainment &amp; Film                                </option>
                                                            <option value="Environment">
                                    Environment                                </option>
                                                            <option value="Europe">
                                    Europe                                </option>
                                                            <option value="Exploration &amp; Travel">
                                    Exploration &amp; Travel                                </option>
                                                            <option value="Fashion &amp; Design">
                                    Fashion &amp; Design                                </option>
                                                            <option value="Fiction">
                                    Fiction                                </option>
                                                            <option value="Food Science">
                                    Food Science                                </option>
                                                            <option value="French Language &amp; Literature">
                                    French Language &amp; Literature                                </option>
                                                            <option value="Gardening">
                                    Gardening                                </option>
                                                            <option value="Genealogy">
                                    Genealogy                                </option>
                                                            <option value="Geography">
                                    Geography                                </option>
                                                            <option value="Geology">
                                    Geology                                </option>
                                                            <option value="German Language &amp; Literature">
                                    German Language &amp; Literature                                </option>
                                                            <option value="Health &amp; Safety">
                                    Health &amp; Safety                                </option>
                                                            <option value="Hebrew Language &amp; Literature">
                                    Hebrew Language &amp; Literature                                </option>
                                                            <option value="Heraldry">
                                    Heraldry                                </option>
                                                            <option value="History">
                                    History                                </option>
                                                            <option value="Horology">
                                    Horology                                </option>
                                                            <option value="Humour">
                                    Humour                                </option>
                                                            <option value="Industry">
                                    Industry                                </option>
                                                            <option value="International Relations">
                                    International Relations                                </option>
                                                            <option value="Italian Language &amp; Literature">
                                    Italian Language &amp; Literature                                </option>
                                                            <option value="Jewish">
                                    Jewish                                </option>
                                                            <option value="Journalism &amp; Media">
                                    Journalism &amp; Media                                </option>
                                                            <option value="Language &amp; Linguistics">
                                    Language &amp; Linguistics                                </option>
                                                            <option value="Latin &amp; Greek">
                                    Latin &amp; Greek                                </option>
                                                            <option value="Legal">
                                    Legal                                </option>
                                                            <option value="Librarianism">
                                    Librarianism                                </option>
                                                            <option value="Literature">
                                    Literature                                </option>
                                                            <option value="Mathematics">
                                    Mathematics                                </option>
                                                            <option value="Medicine">
                                    Medicine                                </option>
                                                            <option value="Modern Language">
                                    Modern Language                                </option>
                                                            <option value="Music, Dance, Theatre &amp; Opera">
                                    Music, Dance, Theatre &amp; Opera                                </option>
                                                            <option value="Mystery &amp; Crime">
                                    Mystery &amp; Crime                                </option>
                                                            <option value="Natural History &amp; Science">
                                    Natural History &amp; Science                                </option>
                                                            <option value="Nautical &amp; Maritime">
                                    Nautical &amp; Maritime                                </option>
                                                            <option value="New Age &amp; Esoteric">
                                    New Age &amp; Esoteric                                </option>
                                                            <option value="Nursing">
                                    Nursing                                </option>
                                                            <option value="Ornithology">
                                    Ornithology                                </option>
                                                            <option value="Periodicals">
                                    Periodicals                                </option>
                                                            <option value="Pets">
                                    Pets                                </option>
                                                            <option value="Philosophy">
                                    Philosophy                                </option>
                                                            <option value="Photography">
                                    Photography                                </option>
                                                            <option value="Physics">
                                    Physics                                </option>
                                                            <option value="Plays">
                                    Plays                                </option>
                                                            <option value="Poetry">
                                    Poetry                                </option>
                                                            <option value="Political Science">
                                    Political Science                                </option>
                                                            <option value="Psychology &amp; Psychiatry">
                                    Psychology &amp; Psychiatry                                </option>
                                                            <option value="Publishing">
                                    Publishing                                </option>
                                                            <option value="Religion &amp; Theology">
                                    Religion &amp; Theology                                </option>
                                                            <option value="Russia">
                                    Russia                                </option>
                                                            <option value="Science &amp; Technology">
                                    Science &amp; Technology                                </option>
                                                            <option value="Social Sciences">
                                    Social Sciences                                </option>
                                                            <option value="Sociology">
                                    Sociology                                </option>
                                                            <option value="Spanish">
                                    Spanish                                </option>
                                                            <option value="Sports &amp; Outdoor Recreation">
                                    Sports &amp; Outdoor Recreation                                </option>
                                                            <option value="Transportation">
                                    Transportation                                </option>
                                                            <option value="War &amp; Militarism">
                                    War &amp; Militarism                                </option>
                                                            <option value="Welsh Language">
                                    Welsh Language                                </option>
                                                            <option value="Westerns">
                                    Westerns                                </option>
                                                            <option value="Women and Feminism">
                                    Women and Feminism                                </option>
                                                    </select>
                    </div>
                    <div class="mb-3">
                        <label class="form-label" style="font-weight: bold;">Price Range (£)</label>
                        <div class="row">
                            <div class="col">
                                <input type="number" step="0.01" class="form-control no-spinner" id="price_min" name="price_min" placeholder="Min Price (e.g. 2.50)" value="">
                            </div>
                            <div class="col">
                                <input type="number" step="0.01" class="form-control no-spinner" id="price_max" name="price_max" placeholder="Max Price (e.g. 10.00)" value="">
                            </div>
                        </div>
                    </div>
                    <div class="mb-3">
                        <label class="form-label" style="font-weight: bold;">Publication Year</label>
                        <div class="row">
                            <div class="col">
                                <input type="number" class="form-control no-spinner" id="date_published_min" name="date_published_min" placeholder="From (e.g. 1998)" min="1000" max="2100" value="">
                            </div>
                            <div class="col">
                                <input type="number" class="form-control no-spinner" id="date_published_max" name="date_published_max" placeholder="To (e.g. 1998)" min="1000" max="2100" value="">
                            </div>
                        </div>
                    </div>
                    <div class="mb-3">
                        
    <label for="date_listed" class="form-label" style="font-weight: bold;">Date Listed</label>
                        <select class="form-select" id="date_listed" name="date_listed">
                            <option value="all" selected="">All Time</option>
                            <option value="last_day">Last Day</option>
                            <option value="last_week">Last Week</option>
                            <option value="last_month">Last Month</option>
                            <option value="last_year">Last Year</option>
                        </select>
                    </div>
                            <div class="mb-3">
        <div class="form-check form-switch">
            <input class="form-check-input" type="checkbox" id="collectible_only" name="collectible_only">
            <label class="form-check-label" for="collectible_only">Collectible</label>
            <i class="fas fa-question-circle boolean-help" title="Collectible books are generally older or harder to find or usual or collectible in some way"></i>
        </div>
    </div>
                    <div class="mb-3">
        <div class="form-check form-switch">
            <input class="form-check-input" type="checkbox" id="clearance" name="clearance">
            <label class="form-check-label" for="clearance">Clearance</label>
            <i class="fas fa-question-circle boolean-help" title="Clearance books are discounted by an additional 10% on top of the 10% Buy Direct Price!"></i>
        </div>
    </div>
    <div class="mb-3">
        <label for="order_by" class="form-label" style="font-weight: bold;">Order By</label>
    <select class="form-select" id="order_by" name="order_by" onchange="handleOrderByChange(this.value)">
        <!-- Title -->
        <option value="title_asc" selected="">Title (A–Z)</option>
        <option value="title_desc">Title (Z–A)</option>

        <!-- Author -->
        <option value="author_asc">Author (A–Z)</option>
        <option value="author_desc">Author (Z–A)</option>

        <!-- Price -->
        <option value="price_asc">Lowest Price</option>
        <option value="price_desc">Highest Price</option>

        <!-- Stock listed date -->
        <option value="listed_date_desc">Newest Stock</option>
        <option value="listed_date_asc">Oldest Stock</option>

        <!-- Publication year -->
        <option value="published_date_desc">More Recently Published</option>
        <option value="published_date_asc">Less Recently Published</option>
    </select>

    </div>

                    <div class="text-center">
                        <button type="submit" class="btn btn-primary">Search</button>
                        <button type="submit" class="btn btn-secondary ms-2" name="reset" value="1">Reset</button>
                    </div>
                </form>
                <div id="totalBooksDisplay" class="text-start mb-3">
        <p>
            Found 1 book, showing 1–1        </p>
    </div>

            <div class="accordion" id="searchResultsAccordion">



    <div class="accordion-item mb-3" data-price="2.94" data-dateofentry="2025-05-29T00:00:00+00:00" data-published-date="">
            <h2 class="accordion-header" id="headingresult-1-0">
    <button class="accordion-button d-flex justify-content-between align-items-center w-100" type="button" data-accordion-target="#collapseresult-1-0">
        <div class="d-flex flex-column flex-md-row align-items-md-center">
                                        <img src="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAsICAgICAsICAsQCwkLEBMOCwsOExYSEhMSEhYVERMSEhMRFRUZGhsaGRUhISQkISEwLy8vMDY2NjY2NjY2Njb/2wBDAQwLCwwNDA8NDQ8TDg4OExQODw8OFBoSEhQSEhoiGBUVFRUYIh4gGxsbIB4lJSIiJSUvLywvLzY2NjY2NjY2Njb/wAARCAH0ATADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDpwWYlHbGD1HANRyTIrBOdxOM0Xu8yEW+Ogwv/ANes62W+W/Mc7FkIycDgZ7VyNnvQgnFyulZXtszTYyMpCZYD759qq+aWJgjyy46Dn88VrW7QCNlHbue9Eenzq5nSMLH/AAsOpPvT5W9jNVYxvdW7X01MqNSowUK88kA5pZBK580BmUDG0e3rW2t9aRMqOvmyjkrj7uPU1C9/HdSGE7EJ/wBXgYyfwo5V3BVZt35NO7fQwWuDNG0dwu0cjYw6fSq1u4iQr028A9RitG4s71HJn+UMcGR/SmyraiNrezX74w8r9c/7PtU2OlTjay1T102RS2eU+5DmNuWx0+oqZG+YMM7DwFH86a0UnlrDMSuBhPT9KpWn9oi4dJfu/wAP/wBapva2m5pbmTd1p+KNiaRR8sPyqRwp6g981DiMLhxliOR0/IVWlLb1lAKOn3lPf8aUYuGQrncDhh2H507kKNkvxZBKq7v3anyD0Ufwn1xVfUZ1aBrdcOgwd+Mcip9Us5YmWRDjscdCPwrLubgrE1lH/q2O5yeufY1Ena6eh0U1zcslqUwKOlHAGBRWJ0hRntRijFAwooooEFGaTmjBoAWik570tABRSGjNACg0daSjJoAftGKbgZoBNKOtAhM4oxS/WigYmKMUvFFACYoAo4ooFqFKTScU7igDvQhcbyNoHbuKICzcSnLgkLjqR2zVkNEsPlswDHq3UmomCGQOoGB8vPUV2Hi817q3oT2kUCyiW5G/P8I7VoyXE+xnhH7v+4TjgVjrKpfcGwFOD7mrhlgniaORiu8AdeR75qkzGcLtN6/jb5HJ+I4praUahaS4glbDxqx4Y8kHPUGt7QL2x1yNViiSG8twCVPXA4LA1Yv7S01TTH03YHvolxDMBgexYjrxXE3FlqegXSzoSrLwJF6HPUH2rKV4S5t4v4vI7qfLiaPs2+StC6g3pddH5pnfz2r348vO9jwvPH1rEvNOmsm2kZj7kdfpVrSdUtbqJZkuBGy48wE4y3fArVnuY5gGhw9weWTsPQ5PGa092SucqlVoz5Gvd6pq2pzMDK7KsrhUPr1A9xU91JF9y1Pm7MKXPB9yKgmBaSSRkw2fmbpmoIb2NW8pwBk5Q+v41F7HXy83vLW3RbEssUMkZErnaepHGPxqkGYSiIPt2nC9sj3NTTuAzeQSc5+U88darRTiWMAkE52nd1yaltXNYJ27r8id7zzImtY1y6ZbcTke9c44YsxbnnrW+9lLbvHJGm5ZBjd168Hiku9E2gKHw/X8T0FROMpfI1pzpw0vpL8+pz+KUDjPpUsttNbsyTIVKnBzUVZPQ6E77CUUdDTiM8+tAAOlNOaM9qXOaABSB1oJpKUDjNAAelIKDnFKBkc0AIRSU/P5UBe9ADcUYpxxkUHmgQ2lo6c0UAHfmjFGaD+lAxKQ0o4pSKAG0UuO1GKAEpaUgijGTQK53sbxqxV/ug/Ix5/Commkd9qgBB1PfHtUOoedbgGKJpYwRkr1H4VIIslGAIDjI4/nXXfoeUoqyl32+RYeW2EYlKc52kYz174pbZllibPyp0B74pVtyCDIcr6j/CnzQKqxSwnGWAZVHY8HOaepneO2t3s+hNYxvBPtj+cEH5s9Qe34VJd2lndwTW9wDiQY3n+FuxFR3Hk7FVCRuI5H8OOucVNBDJcyGJASOqSdsdwQfU1S7bmTbv7S/K112enUjsPDmmvaLDHAIjn5bggBtwPOPatpbVUgMaqJZo+D0Gcf/WqBNNmgwiSFCwycE7Qfb0q7HCyxJjAYfeb19zVxilpy2OWtWlJ3dTmTd1f/ADOe1K281gIO3UY6fWsyPQbmRldkACHlzwPXiuqNuIw7SsgQHop5OfWsmUzzylYW/drwUJ4A6ZHriolFdfuOqjXny2i0kt5M5/xLZNpgiuYG3BzlgDxnrjFc3CzPKZd6oY/3m1uAxHO0e5rsNYvbC1sns7wLKZeEYYZkb6VxrWzxFRPmMON0bHuO1c1Ve9p812PVwcpSpWnvspfzLyO+sLvRLjT1uJyYG4KrkHbnjOBzio9Xv7XRolbaLgSr8gJBznp64rgMupOGI7HB61IZpGi2SSM+05VW59icmn7d2tbW25H1CKnzc7cW7uD/ACTHXF3PdOWmbOT0/lUIxSUlYtt7naklotELR9aSloGFFBNFAhKXOKMUUDCjNFFAgoz2pKKAF60UmTS0AFLnikzRmgAopc0lACijJ60gzS0AFBPT2pDRQIdnvTaKBQNHoMaMk+53+8NwSrwVWVSQqjr/APqqtsVmEhGVAwVP3s/Srk8McUCybTI5GE9ef8K7V1PBm7uPd6aFRnm8whIsxZ59auNbi1hY3DAGQb41B5HcjFEVvdFElQDacEnuPqDVK+KrdO8soaKLa4WXoW/ug9qe2pK99qKaSW9tW7CrdRJIrCFuvzMR1B7Yrasnl8/YqEDbkqBgAdqyonMn2d2TbFNlgByPwNac822yEdsxWWY7Ucdcg9/SnHvfzIra2ilq/du3dL/hgnedpzBA2BuG/ceQD71YaK3jj2CVtz9WLH+vFUAPsvmfOTct98ntWb5rzAeR+/3Eg4OefXj0p81vVkqk5Ws7RjbW2/my/LcWYDGUbyn3QDnOPxqhdaiZC01ugjt1U5kP8J/+vUUdlcyFgBtHRmk4Arnb+eeOQ26sGRmwFB4JBxzWUptK52UMPCUrKV2u+1vQdcRxXkatdy7ng3MWXjgnPI71hSMWdvmLLk7SfT8a6AR28Vn5sjH5DiRf4t3oM9q51iGdmAwCeBXPU6d2epQ+0leydl2XoN9qWiiszYTFKaKBQAlHNLQKAEpRRiigApKWl4xmgBOlFFFAC8c5/CkooGO9AhOtFLQKYCYoxS0YoGIRRS0UAJk0uaKOtAhMUmDSkGjFACUU6jFAHrxtoZJi4kCJH8wLYBz6U4TWiH5iST9wYwMn0of7LMzNMu5uAp7YqdVsbhQjfMycZ6EAV6Nu1j5Vt2XNzNbadPmZ+q6gtuLdVRhJMdqqo43DkAsOmaxL7RLi7hk1RAzSTD97bZDbcdSvTniutlaDy9qgEDpnse3WsganNFcsi2xaELuaReRnPTFTOKe708jfD1JxV6cbSWsnJ7q+xX0PT5VsUt7wYdGEsG7gp/skelakEP2mcM5JMRI29B7EVDJLaN/pckmxVUlsjnaeaq3F9cwA3Fug+UHaCfmK9cgChWil1S/IJe0qyk1pKXfRJvdIszRl74NIQsYODn+LtisWOa30TVbmS2JcXBLRwjhUYD5iPrWy08T2ytJICsgyh7jPY1nW1lHcTyvG0ckkIOUzkgEc8e9TLVq297pmlJpRkql+Tl5HHo9f8zJufEv9oO0HyjGGLE4Hv060kenR3Obgg7h87SkEKQe+D6VZXwfFKvmohK7juwQOD6fSo5V1HSjJaLIZrmIbo5JBuAiPQE8DjFZ2nvNXXdHapUfgw8kpdU/xM+4t7aR2VLjzZOoiU8MV53E9uPWsK7kWadnRQq9AB/WtH+04UjmDDbdS53yRqBknIweox9KyMY61hNp7HdRjJX5r6aK/4hRRS9PxqDYTFApc8Y7UACgBKAKXpRjAoE/zDANJS4pwXKlqa1E3Z+oyiilxxSGJS0AUEYOKA8g60nb2pfrSUAFL/OiigBKP50tJQAUvvRRQAdsUUUtAhKSloIoBCfWilpOtAHpjXDtD/o6cR8DPSmT+aGjaNztYjcpPAb+lSwuJFdlGxSQWHpU8USXGY2UFQDnJ/Ku/c+fuo9Nt+pDvjiPnTSkg5GByuenUVLFfrsYR48sDCkD8PxqsqxWkby6gCYImJ8w9FB9u9WESzmgt5bdgbeYZiODk56e9Cv6fmKSjbVNq9ub7Pe3qRxQRXFxvnQqNpV+4KnrThFbwlo4lMjrkRMTzj0NSyxmFihb5FB3DPOKrRXAuWxaAGXB+fspHFGi9Qu5apvlt30XqOWwjTMdw2Wx/qk6BW9ag0/SLfSbh54Y3AcbXkJzkZzyKr3+pRWDmUEyXZGxj/CPr+NUYfEE0atPeFpHfKtEeEUjoeKlygmr7rX0N40sRKDs7xnZNbX9EW9d1DW9O1BU0t0ktpk6hcmM98jOKyZvEUoh8q5QSXCqyyFht3Z6jiqB1++Zws7KI1OflGCfQ59qz7q4Ny5Y5Lep7+prCdXdxb16PZHfRwiioqpCN4r446N+pCzb2LEAZ5wKTvz0oorE7RKKWpI7eWUZRSRjOfp9KA9RgU4z2pSowMHJHLelPVSBz3qM+o+lAg4oJzSUoGRQGwlPH3T6U3lSD3pWOfpTXUT1aG0HOOaKUknrSH2Ac9aQ0oz1pDQHUKKUcUlABR/KiloF1EopQP/1UYoGJS0UnNAhfpRTvLcKDtPNJmmLVie9A680uKKQxtKBS4z05NIRzQPc9ejazmstwwrNyTjBNVlCQsfn5PAB9+ecVHHGupQiaJtlgQGQdCT26U+O1SB0iuJPPkYblK9QB0zivR3tp8z5lJR5lzO923Hdryv5CM0OqwSWjxs6MdkgHT9Knt7SLSrQwxgGND+7izkp9DzVSG78rzEB8raxPy9Sf9o1Uk1KZpWcP8sg2nAzt7Z9s0rpavfYtU5yvFaQvzWb3ZBqOu29lMsLxszSErMQR0PQ5qCLxNpVpC8NtEyzNzuPIB9z3qjqtunlv5nO4D5scgD3rFmjSAx5+dHHJHUf16VzyqTT6W/I9OlhaE4K/NfrZ6No1rmRZZ5D5gZJl3YXHX2zVVnjMDAgbjwWY+ntVMkQ7Gjky4yNrdh261XlmdiVLZ5ycetZuflqdcaVkknovlsRyKVPPTtTfcUMxbGTnHApVUlhj9ayNhvvS4x1rorS10+7t0kdNrBdp9PqazLqwMMq8ZVycleg54/SrcGlfdeRnGrGUnHVNdyvZwLcTpGWChj1NdHBaARJDbqw2MGBPViPp0HtWdaKsUW4qNynqemOoINaUN5uA2ng8Bh1zWlOKS13ZhXlJv3dl91zFvrXypXWMfKxyoBGB6gd+tZ5VgdhGG9DxXWtZQNG9xOoCgExPyef4sj61zEyANlX3+hPWpnC2ppRqqSt1WjfmQcc5pQT07UjDBp+AU46+1Zo2dhh5pygEdcGmkc0e1CdgauhXxnim0tFA1sKOKXAPtTaKBWButKMUlFAwooooAOac6bQMHPr7U2lB/KgQKuSBnHrmtGFLHcBnJI456/nVFwucocqe1L5o24Vdrf3h1pppPoyZJyXVehfcshZWXnsOOlUJNu87RUrXjNGF2/vMYMmSSfwqv/OnKSewoxa3EpaDQOfpUliZIPoaQnPJ6044+tNoBHqtte2Nja/Zo1AjTgIOin05qtPcwtcBrf5ONxOefpTLqzkkIXAA6uAeT71ELdZomEZAMRAPXA/Ku9t7W22Pn4wp/Hdty+LW+/cgnfzC3Pzufm/xqFP3aM2d7NhQvY49aVrZog6ud24/u3HLD/Z9xTAC8YEbApnJx1zUM6YpWsnoNlcXSuX+TadoXHA7cVTi0lJZ1ljfGOCG+6eMd6ddamkUm6LDZ4Knrx61WPiAI7EJ8rcqPRhxWcnH7R0QhWUfcVk0XLrS4ITFNNiTYNrr14Nc9qMMEFwUtzmM8jnOPapL3Vbq+GGOwdwvHTv+VUTkN83Wspyi9Ir5nVRp1Iq85Xe1lsN4qRdmwqwO7+EimHHbrTlIXnAJrM3L0Go3MUSxBlMUQxsI5wfp1qf7QbuIQxo0RZsyMem09NvesnJySOK2LOa42ose1QPbOfrWkG3o3oY1Ipe8kr79izHbB0Jb5VX5Np6Pj+L2pV2QqI4uX56Dt7fSkeIs4LEjfwc9M+2elNht5GZdgw6feJP8I4IHrWnyMPNvTe3QUzzxEK0jSgAg46At65FZdzbSndJj7vUj0+ldSlvG6jaM92QDO4D29qR4rNQz3LbZSuIY1I3Z6AYNNw5lqyI4hRekbvrb/I4vaTn2pUO3r+FXblXkncImMnsOPqahktHjjMsjL7Lnkj2rFpp6a26nYpXWul+hXbqaSnbeA3Y9KTPfvUFh2wfzoxQBnp25NBoABxQT6UAccUYoCwmCaXAHXrR70Y/OmJ/gJRzS4xRikMKMUUUAFKATnHbrUsVtJMpcf6tfvHPT8KlkjdEVIgAj8bs/Me/zD0qlF2v0Jcle3UrE5PP046UDAPIz6CnuBgAAcDGemajHNIYEUDiigetACEc0UppKQzR0/Xb/AE+UOXM0Q6xuc8exNdrp95bXsP22wxsf/Xgj5gR/CR+NecsKu6bqc+nSjy2/clsyR9j2ranVcXZ6r8jlxOFjVjzQSjNfJNdmdVeLskZYWPzZIYHOD7iqsJSAMjnaGJ+YZ4/OtKzfTdU2yW8uX5+XoR+BqN9PmDvt4weSfUe3oa3avqtfQ4YzSXJK8Wt76M5TULN7aZn3blPzo/qprPJP4elbXiK/iuJEgiADKPnK9BjtWJ0rlmkpOx6tFydOLkrNrYUDn6daD1o569aOlQaAWJGKO/tRjJAHXsKPY9aADOTx2rRsoLloy8XzsCCV9M+4qiiMSCq5A61qWl4bNChBilPLAdCD/Wqha+uhFVvl91XfZl4QSI32e5PO3eAeR09famwahbGUJMn7ofK4U/e981T+1uQzdWbuf1poi3PsiX9454GOp9q25trHP7O6fP8Ahpbuzdm1ESsF01fIVMru/jx3BPpVFoGkJZgWlJyGJyDj396kXTtRtXXzYvlcdTgfiSDgVdit5XwJsrs5bJGD+XWr1e/3HPeFP4Gmu97t/MzbjaDGEyH6/MMZ9efasq/gP+uByc4YE5/Kug1GaOSP7LakiIcSjAJ454J5GRWVIkbwyG1G0r/CeCVPfcc9MVE10N6M3ZNq3r28zHBJ78DtQVNKybWK0obJx2rBW6nU79COl4HUU9l/iyMUykMkiyG+TliOlMJLdTyKASpyODSUBYKAcGiigBSe/rSqA2ecEDgUmOOaTHpTEGCOKdsOKcTuAY9gAPwpMkjPYUK3UHfoCs8b7lOCKt2wkvZPJXgYzj098+lU9x9etPiYK/zlvLJG9VOCwHOKadn5CkrrTc6CDSNMtlWTUbxFdsFY1OSD1AIHPNULyKyuZWltozGuCCo6ZBxuGfWmObG63XQAjmZj+45yqgcHJ4PSoxciXCpwIwWOeMjvWrcbWsrPbq2c8YyvzOUm9mnol8luQiPypCuN49DTJJCy7NioAc8Dn8TUzXpMiyIvzINq59OxqsztIxkk5Zjkms3bozdX6r/hxuKMClNKakoaTxgU3nOKU0DrxSKLEEnlEukjRSr9xl7n0NWptb1R4/KeXgjll6n3yKz+2e9JjgH1quZrRO3oZuEW7yim+l1cQ8ksSSx5OaM4BHrRxkUd6k0FB4xTTzS/5FSZAA4zjrQBF1pe2fSjGeaftAOByOxoAI3IOMkA9qtKrMQoXcc4A69arBcnB6j866HT7Z4IFmO0lwCN3b05HrVwV2ZVZqCv12SEttEIjMt3N5MmQEh6k57nHSr9usen3cVwV8tIhkN94knggjn+VVs3yTibYTBn5pOoGfqex71aZ1ucRsd0r8Ovo2Px7c1uklsrNdzhnKcvilzRkndLonuv+HHy6hPft/snO2THAI5FVxGw3RPIcsAzSfePPYVr2WgyJE/2rAVRhEHU9x07mrWl2U9krxTRK6SEhJAvJ9pM+nQVooydr9TllXpQUlTs+W1ltf0Zy9zafZ7ZWkBKMSoc/fHcbsD0qsskV7G5jXYVOVH949MZ9Mc13j6UNkiRoGEoO5SflJIxnvjFcHfWU+jXTR3CMUkbFufujP0Gc1M4OOvTqb4bERr3inaa1SvuuuhkTwG3fDkE5ORnPPNQZFaVzGjRtLeL5crjMTZGCfbGc/pWbiuWSsz04O613Wl+nyFY5GKQEij/ADmjGfwqSrJCUdaUDPfvQQAeOlAwySeetBOe2MccUUUCFAGcE8HvQwAOM59xSdOaPrQFtRQcf40HBPAxSUvQZHegAopOfwp6xl+F5PU0Ceg0nIyT0owewqUxqq7xhh2H+P0zSHYACDl/0FO3cV+xHzjmilye/XuaKQwApKWkpgMpRycdz2oPJpB1pFDsY60Z4wOnpQCCcGjHb070CENA9aCOcdaVccjv2oGKO4HTNLsJYxry3p9Kbjn3zUtvG8kgSM7XPRv6UBtqQg4yPzpwPY96esDvIUHMnOR/WrjaRdrbm58pzGvBwpPI5OSAQKai3shOcY2u0r7XKaZSRWHJBzXVWEsEyiOd1jt1HzO5Cjjpyev4VztpErzCEhldshG/2u3FdTa+GmvrRY7tvLlVCC+flB/vMp4rWkpdFfyOTGTppLnly+a1fqkawsbfULUxJJuhwCjRkbcehA61NZaKlqGliUL5pB8zqwA9z0pmiaLa6CGMt0bgt90k7VUd/lzj8a0L++227BEyvVgDyU77RXXGKteSs+254lSrPndOlJypt/E1ZP5MWa5EaJFJwScecnYf3gemeaUXcdtH5cYJcHJ3HLN7+9VPMgkjEVvlIZBxuGQPwPtVR5HtJAy4ZFB4fkkHj8BT5miI0VLRrXez0uah1GUxtsiCnse1c5qscN9MZbxiZQQIoc55Hdc9eKtS35MbKhKyHI2EfqKygHuJy91uZ0+6V64PYGonK6tv+R14ej7NuSXJbqtzK1WUGIweT5aj5kyMEeoBFYgxn5unfFbmtPEWMYfYNoKKByccEGsTGQT+lcdX4j2aH8NaWvqIRQfejBxn0oJzjtUGwYopQRj39aSgAooooAKOlFLuJJJHJoEPR1yQUB3dPQe9K6KTuT5UJwO4z9ajAH8Rx6UuW4Vj8gPH/wBancB+4bRGQNwP3vUU4wlEEkb5HfbmmzeW0mYj8mB2wfypI5pIhhT8pyCvbmnpfX70TrbT7mG/5dhGQDnH+NMpc+2KM85pDCiigZpAJzQABS96TFMBuCaFGSMUc5wKUYA685pFdBcY596N7dO3pS4yDzmm84APWmxISgHHPelyOtBHftSGHXmr+kLE9wUlDHd93ZkkH6CoLSzkvRMISoMCGUhjgsBwQo7nmuo0C1+z2v2+CPyiWAWRx95OC3JJ9eK0pwbkn03MMRWjCEl9r4Ur21exetfCCskVw5Ecyje2ecZ5CkH0rUj1Cxto2i2tMq/MwUHBYcdDVaO9N0Sqo80rHZLECRyPZc8HrT4YZI5Ct2UgGCwhUgsQOTn6V2JJfAvVniVHUnf28r21jFOz+XUqTahBcXLTmJMHBUFfu477gOueKsrerKmF/dFu7HrjisqS/jk+RgDh2KkLsAX+Ffc49alTau11VgJfl56H1OR0qebXe5s6S5VdNW0V3fY0m1C2MkNu3zSSZw45AC8HIqYyRoqkkySAnBA6e2O9ZkNq87hAoV14Lg/r+VWHZod3mMWQjAc9QR2/SmmzGVON0ovXqitqV1fiRDaRjylOW3Zz6Ee3Bqd/nXJIbPUHpUlteRywgr+8zwxAHH1FDxsV3Z8vIyQaPO97lXtaLiouOl+r9TNKujyRyTCQMSYwFwU9F3DrUNu0ib5JG6E4fsCOoxVia7s4AUI37ud2evYZ9Kwr/UJ5PvqUjyQMeorNtI66cJT0tZO2r0+5GdqDiW7dlYlCeA/UZ69Kqn5TgHNOc856k03GTx1rlk7tvuenFWil20A5x64pD2oBK5I+lAHIyKQxW5OcAewpKVsZyOnakoAOtFKMZwKDQAA/lQaCOKAMmgAJz1pefwFAXHXpSEjoBTsK/YMccUvHTPNIDSjGaQxMc0YpxFJTsK4lLSUtIBO9LRg0fypgN64xS7QOvWmj9acCAcmkV0H42r700kEc08BevOD2ppXPHJA4JqmQtyMkVpaXpE2oo9wzCO1jPzN1JPUhRV7T9LtLiy2qrSXk3CccA88j29auW9lJpqCG5OEQkMgPJB5PSrjT2ctV5GNXEK0owdpp213t1aRY0+106zz/AGeu64bkO53Mqng8DtUVw0A8trm4bymOFt0wAFXpxn5aRbw2WRaBUgkyRHj5iDwRn0qrcTRzBQgXPDB8YxjsRWt0lZW9FscsYSc+aTbT+09Zf8AZBqOo2V+32ecJbP8AMCAMhemM4zmtb7RbXbGfexlfoAuRwOQSOmazYIh53yMNrchSOh6EdKuNEAxSIAF+ePbntRG/e6vez/QdVQck0uWVrOS0uvMkhWN2JwN+foMe+farUTvNE85URtEfLZe7KONy1UjcwM0pbEG3DxkdCP4gaswxW7R5l4R8MdvBIPc+1UjCff0s9/VFr7TaxqJGIVx3zgk/jiub1TW7m4l8qxYxQcbmcDJb/eHSuivNNtr+HyXKurDajd1PYgisT/hHrq1OL9g8SD5EHcZ/iPfiifPstu6HhnQTcpO81tGX6Fu2McsHmWishbbl2yuWX0wcEZpJtT84BZS27OyV1598AdqVgAoiyFjIwkUQJzjpwMEVNDpfnAzvC0CgDzXclFz2IGMk0K+y+YN003Kff3e//BMmVGndlhjLtnquRgdOhHap10C7eCS8uv8AWg7djn7wA4IHrW9aXNvFAq6eoU7irTzDA+XqQtQX8yPukmlM2Blto4AGTk+1HIt27+S2D6xUclGMeRJ7vWT+XS5xmoW0dsSpLecDhlYYAH1zVHYevpXUXrWJtGaNfMd2G0t831y34VhTwSLlyMKDjGRwOoPFc84Wen4Ho0arlHVNNaa9SoQR1FKQTzTix7GlGAmT3+7UWVzW7t5kdKFBpMN0P40DP4Ula+o3e2mgEYoNKTxnFICMUPcFe2oZJ60AkUnajtQA7JpKMmnYz060BsIgyc0pFB+U8UZOarRK3UnVu/QBnp3pKm8piPMyMdzUbKM8c0WdgvZjKXvRRUjA0A0vakFMQ3kfWgbs8Hk0YPHvSqQDSL6DwSDz09aVQScZ+9wP60wsM0+OVBIjvn5eePbtVadyLPsdPYtd2Ft9nSQOowUOP73UA0SyGON4nUuH+bPXnvz71ljV4Ac7XAyCMY4x1GM0qa5BuO5GC+wzkfnW3PG1rnJ7Gbk5ct29XbR3Jw6MFiY4QD5f73PoR2qCRRZg5lwjHBGPxA71H/aVqZN0cZC+hA/xqut3bJMZSpfPZhx9cZqXJdGjaMJdnbe3dlxfte5ZkBTd91j1x64rYgZ5EJC/MvUt37Gsg63bMAGV8r90gDj9aE1yJG34c4ORkA1SlFfaMp06kl8FmjXgR4yVkkzk5xjt7itEgShYiRubjpxg9+K5pdY09nMs3m55KooGfpuJ6Vo2vinR4wRPHMAcEBAOPqc5OKqM4bcy+bOerRq7qEm12XXyN6OJbclo2yE/Jm9KW7gluiiRxl5pBmSQ8BMcDmss+NNIKgFJiVx1RefyNSf8JxpBtjCY5w4+6wUfXJ+atOentzo43RxSal7GTd7Xa/E1Ft1sYmjslVWHEjuRvLAdQTwBnpWdqF/9ksGmlAluVBXYxZwWP0PTFY+oeJLK9+aNZUbYE24GCQc7jzVePXrVA7yK8krcKCBgDHBz1zUyqx2TX6G9LCVNJTi273a6v59gtJr25KzHcqH/AJZjKqB7H3FSR2AMkkqSSND/AMtWZs8f3WxyapNqsHlmJN4XnAIHrn1praojAZeTpgjHGPzrLmj1dzudOd3yrlT0tboXnltre0O7L7m42HgDkAE+vtWaziYF8HbzjJ5PopxzUiX9uFZQhKnkggYz60+K+0yNNpVyT94BRw3qDmhtO2qSHFON/dk3czpIgCGUfKew7H0oeIhVcN17GtCbULI5WAMqkZ5A5PXn8aVLzSYoHiDSybuQGUYB69ycfhUcsb/EjXnlZe4/S3TzMhshjk5PrR24qzJJbONygiQ5yCMgemOagY561DVutzVO/SwzqeaXAHSjHH9aSkMWkpRjnIzQeaAAUoOD0ptFAhakhRmYFQD7HpUVWYJ44lII5bHb+VNWvqxO9tB1wExheD6Dp71XH0qSWRXOUyMnJ/Go85qm1ciztuIRQKXqaBSK6BjFGKd1yKTpxinYVyMYJ56UDrSUo9fwqDToOOCKaVIxQAc09sDrTsTew0HHH6UhGO2PrWz4Ux/a7uWEey3nYSsNwQhCQ+3nO3rTpoE1aSW6vtW+2WdjD5k08MW1xuYKsaowQEknqatQvFNbttJadDCWIUKrhJWjGMZOSu3eWiSSTW/mYYPWiuq1KztbiMNC2y0W1sF3tGplKyOy7gc/K3rg81Wfw9p731+lvPKLHTmEc24RiQyMxUKjSOiYwM5JH0odGV9LP+v+AKONpON5Jx6tWbtto/N3Rz1GeK3U0Wwsp/tN9eGS0W6S3tTbKrmViFky53bVADAHBPNT2yp/wnNyrqPJEl1uXGQAI5Oi9OKPZPS+jclHvv1G8XC03BOShTlVvqk+W3uq/rr2Oboraj0G0vIkn0y6eQXKS/ZIpkCO00GC8RwxHzKcqR9KgNlFYa9Z2Ifz3jlhFzwNolLKXjHJyFJxSdOS1a0bSve+5axNOV1FtyipScWmnaO97+ehmA5OMYNLXW+KNslnKzypeEX7RxzRRhTaIMgwyEAM2ewxjjrVH/hGYGmshHcSxwXRlVzPEFkQwpvLbAx4YdAcGnKjJSaWtreW7sZQxtOVNTmnDm5rLV/Crvont5GGvpim9CQa2k0S1uFhu7a6ddOaGaeeSRAJEEDBHCorEHcSMc1budP07UBpMUT3Atja5jdIlMhJldS0vzBVA9SafspW6XW2q1vb/MHi6akt2ndS0fu2vo/PTY5kkA07I4z64rq9JsRZvFYyhZWg1VojJj7wWE+ueO+Ky/DMUc11qUcpVENnPmVxkJ0+fAyePaj2TvFN6ydrdrB9ai1Uko3VNKSd/iUnYyd+z5cdabxn+ddDbWFnBomqeVexXm826s0SPujHmHJAdVJz6Cmnw1D51qEuJUtrmOeRjNEFlQ26hmzGGP3s8AkGh0ptK1n5XWmtgWLopyveNm0m4vW0VJ6W09DAJ59qcApHpWzBoNjczW5ju3+y3UDzW6sirM7xt5bQqpcKSSCRzTrTw5HcQefPctbpJK8NsXRUI8vgvOJJFKjPGBk0lSn2T+aHLF0Eviatv7rvfVWtbyZhkYpvtW2nh+3kihRrthfz28l1HEEBjxEW3KZN2eQhwQKqaLpsOqzmCaSWJiVVDFH5gBY43SMWUKo/Wk6crpWtfbX5lrE0uWcuZtQ+J8r2va6XVaMpLzkUxsDmtu20C3kEEdzdtHdXU81rAqRhk3wkLuZiwIBJ9Ks6Hplpa31nJfTFr26inkgtVQNHsVJEzI7HqSpIwKpU5uyat5trS5nLF0oqbTcmk2opPW172dttHdnO9B9aDg8j8a2/CxZBqsqzJbyR24KXMq71jPmKMkFW+nSrMlnp3iG+jjgnf7SsaRTXVvb4hkmOcyvygReg6ZNCp3gmrXb0T020FLEqFacZJ8kEuaau7XSeqS8+5zOaTNbX9jWIsLGR7iQX17cPbqoQGMFHWM87geM5z3p39l2kL6hbWdx9puLWGTzxLCAoZZI0HlMWOCd3X/Gl7KXl06rqX9apdL7tfC0tHyt3ttcxDgCnY4rodO07T9P8QWlj9oa6v45QtzC0eIslSSFYsSdp45HNZOqaadLkS2lk3XxUSXEQHyxbuUUNn5jjk4GKTpyUXJ9HZq+3/B8hwxFOdRQV/eipxbTXMnfW3bTfzKYOATRkce9dSiW+YvF7ojW8Nt++g4Aa8TEIUqP72Q/SpE0hPPuLm02Bdb2R6ZuAIjWdTNcMF/6ZqCtWqMtNfP5d/wBDF46CveLVlZtvRTT96H/bq1v2OUzSA5rfOgxWrO1vcLMjW9yzJMil1aJM52q7Abs/K2cj0qn4hVV1FFRQo+zW5wBjkxKSeKTpyjFt6WdrGkMTCpNQhqmnK+22mzM0cUpyaKU46VKNmQj0pwGG6UnBGO9C57fjUGnQdnHNN5Jp3HApOMelMlE1jfXOm3H2q0KiXaUIdQylWGGBU8HIqyddv/PFxGkER2GN4o4UWORCclZExhuR3rOxR6U1KSVk2luKVKlJ80oKUrWba6di/c6zqF2JBIyIsqxoyRoEAWElowoHTBPapD4h1Np2uWELNKuy4jMSeXNzu3SpjDNnnNQHSNW/58LjHb90/wDhSf2Tq/8Az43H/fp/8Kd6n94z5cJa1qdlpa68v8kSwa5qFvJI6CJklYSGB4kaJXUYVkTGFIHGRUMepXkWonV0YfbWZnZioKkuCHBU8YIYil/sjV/+fG4/79P/AIUf2Rq//Pjcf9+n/wAKL1NN9Hdeo0sMr29n7y5ZarWPZl611rffJqGo7VFjG7afaQoEj84/d+VMADJySfSspJ5kuRe7s3Ik87eecvndk+vNT/2Rq/8Az43H/fp/8KP7I1f/AJ8bj/v0/wDhQ3N2uno73t1FFYeLbjKCUko25lZRV9F6ttsWLVb6Ga6nRxuvjuuVIBUtu3hwp4BVuQasv4j1SRg37lWV3lBSNVO+VdkhyP7w61V/sjVv+fG4/wC/T/4Uf2Tq/wDz43H/AH6f/ChSqLbmBxwrd37Nva912t+Wg631W+tVgSBwqWwcRqVBBWU5kVwwIYH0NWD4h1I/wwCLYIhAIlEYVW8xcJjGQ3NVv7J1b/nxn/79P/hT00jVuc2U+P8Arm3+FCdTZOQpRwr1fs2/VdXf8yQ69qZn+0BkWTzvtPCADzSvllse4qpbXc9n55tyAbiNoZsjOUf7wHpUraVqueLGf/v0/wDhTf7J1b/nxuP+/T/4UNzvfXTYaWHSsvZpNJNXWqWyfoJaX91YRyR2jBFlaN34BO6Jt6Yz6Grb+ItRlx8sKY80jZGF/wBeNsv/AH11qr/ZOrf8+M//AH6f/Cl/snVv+fGf/v0/+FCdRKy5kglHCyfNL2bk+ravtb8iSDVrq2WBFSKWO2UpDHNGHADP5hPPfdyDUi69qA83zhFciaQzFZ41kCSN1eMMPlzUX9karj/jynz/ANc3/wAKadJ1b/nxn/79P/hTvVVtyeXCybv7O/V3Xe/5ki6veI8UoYb4Imt48qOI33bhj1+c0yx1W601ZI7YIySMkhWRQ4DxnKMM9CKb/ZOrf8+M/wD36f8AwpRpGq97Kf8A79P/AIUuappvptp8h8uGs0+RqVrq61s7r7mPbWb9pobgFFe3le4hCqAokkILHHpkU+217UbSMRp5UhTeIZJI1Z4xJnesbnkA5PFQnSdW/wCfGf8A79P/AIUf2Vqv/PjP/wB+n/wo5qm/vXBwwrVn7Nr1X9dWRQXU1rFcQwkbLpPLnyMkrkNwe3Iqxp+rXemRGK1WNkMizASqG2yJ91lz0PNR/wBlar/z5T/9+n/wpf7L1X/nyn/79P8A4Uk5q1r6bad9xz+rzTUnBqTTd2tWtrkya3fJH5eyFlEpuId0YJikJDN5R/hBI5FVxfXIku5lI33yslycdQ7Bzt9OQKd/ZWq/8+U//fp/8KP7K1X/AJ8p/wDv0/8AhTbm++nkJLDq9vZq++q16/mWTr+oM8U7LCbuEgi78pfNcgFR5jj73BqpNe3Fzbw21wRILfIilI/eBTzsL9SoPQHpUn9l6oP+XGf/AL9P/hTRpWq/8+U//fp/8KbdS1nd33QorDRacfZq2zTWnp23I/tVx9jOnh/9EaQTNH/tgbc/lUi6jfILQJMV+wFmtMfwFjub65PrS/2Vqo/5cp/+/b/4Uf2Xqv8Az4z/APfp/wDCl7/n267b2Kbod6b1b3W7Vm/miaTWrqR2kSKCAvHJE/kxKm4Sja5bHU4/Kqt1dzXsomuCDIESMEDA2ooRf0FS/wBlaoTxYz/9+n/wqq6PE7RSqUkU4dGGCD6EHkUSlPq3bzCnGgnemo8yVvdabSENLg0lLmkjRkXbinKF9cGgpjgn8afEuAz4DKAQQfUjAIFLqU3oMBwTnpQ/agHjmgHjNAvMbRSk84FJSKTH+dP/AM9X/wC+j/jSedP/AM9X/wC+j/jTaKd33Dlj2X3D/On/AOer/wDfR/xo86f/AJ6v/wB9H/Go6KLvuLlj2X3EnnT/APPV/wDvo/40edP/AM9X/wC+j/jUdLRd9w5Y9l9w/wA6f/ns/wD30f8AGgTT5/1z/wDfR/xplKKLvuHLHsvuJGmnwCJX/wC+j/jQJ58Y85/++j/jUWaKLvuLkj2X3ErTz54mf/vo/wCNN86f/ns//fR/xpgowaLvuPlj2X3IeJrj/ns//fR/xpfPnHWV/wDvo/41HVmxlsoLkSajAbm1AOYVYoSex3DnihXb3t5sUkkm1DmaV7RSu/JXGC6mAx5z/wDfR/xo8+c8+c//AH0f8a6cp4U/sQa5/ZUnlmf7P5PnvnON27OapwafotzFN4gukkstEQiKCzRt8ssuPmAZucf5yMVo6ctFzp3V1Zvbu/I5I4mnaTdGcbS5NYxd5/yJJu7MTzp/+ez/APfR/wAaUXNwD/rn/wC+j/jW5DP4R1SVbJ7KXTGkO2G6WUuAx4XeHJAB/wA4pj6AsWn6pbSr/wATnS3EpkUnEtswHIUnHAyelHJLeMk1rqn1WtivrFJPlqU5U5XWk4raTtzXTasna/YxjcTgH98/P+0f8ab51x/z2f8A76P+Nb3hXRbDU4Z7vVjtty62tqclczv6bepGR14qjpWjy3evjR7r5VgkcXRzjEcWdxz23YwD71PJNqL/AJ3Zale3oKVaNtaC5p6K1ra2722Zn+fP185/++j/AI0vn3H/AD2f/vo/41taNpumaprN7LIvlaFZ7mILMBgkrEC2c84z1rL1exk0rU7jT2+7G/7pj3jblD+RocJqPNfS/LdPt+g4VaU6jpKNpqCqNNLZ9PVXVyAXE/8Az2fP+8f8aXz7jqZn/wC+j/jXV3mn+FrbU7TQpbKYTXiR7bqOViVaTgfKxI69azdJ0WB/FLaHffv4IjIpIJUttUspJUgj3qnSmmle92o6PZva5lHFUZQlPklFRg6qUoq8oLS8bMxvPnJ/1z/99H/GnedP/wA9X/76P+NbAvfBsrmGbTbi2TJUzxylyvbO1j0/OpIfDC/8JBb6XLP5lhcxm4guEwGkiALBR2Dcc+3NHs5fZkpa8r5Xs33H9Ypq/tKcqVouaU4r3lHV8rV035GF58+f9c//AH0f8aDPcf8APZ/++j/jWnf3Ph2eCaGzsJrC/hYLHucuHAOGEgY/KcelZDHavvUyTi7c1/Rs2ptTjd03DXaaV/VWurD/AD5+nnP/AN9H/GmliSSx3E9SetdJqHhuG28PR3cX/IUgVJ7+PcSRFNnaCp4G3H6GuaHTNE4SjZS6q6FRq0qqlKn9mTg9Larr6PdDulPjYcqRkHnNRrjOG6HvTiCp/kexpI0YFcgHBK9x39MinBWVCWyAwO38KvLExgBTHmKCCCByP8mqDfL+7Q5GNxAyR79abVreYKV7rsQkUqng0H9KetpesMrbSlT0IRv8Kn0G2ratL1diIHk5o/lSmKUbiY2AU4ckHCn0b0NC7idqKWY9FXkn6AUh6dPzA9M0lPEVxKx8qJ3I4YKpOD6HA4phBDFGBVl6qRgj8DQNNbXV+19Qop0Uc1wxW3ieVh1CKWx+QNNZXjcxyqY3HVWBB/I0BdXtdX7dfuCkqRbe5kG6OCR07Mqkj8wKYiu5KIjM46oASR68DmgLrXVab67eolL9Kka3uEUu8MiKOrMpAH4kVGFZs7FLkAltozhR1Jx2FArp6pq3qFLjjPakGTwOSegHf6U8KQCrAq44Kngj6g0A3YZipMZUCkKtjcFJQcF8cA+hNIN7Hailz2VRk/kKYnrr2HMFAwOtMI4ozml2sAGZSEb7rEcH1we9JjWnX7zfb/kQ1/6//wD2Q1JBBJrnhKGxsAHvtMmaSS2B+Z433HcoPUjdj8KwPtN4bU2Yd2sUYSNGBlFc8BjxwTUlqL6KRbqwEySJwJoQ34jK/wAq1U02tHbk5Jd/kckqElGTU4qarOvBvWKb+zL1RPYaDqup3SWkdtJEu4ebLIpVUXuSWA5HpW5ca7bHxt9oiYSWMiixuG/hdSNrH3Ab+VZV1q3ia9gMNzLceRjDgKUBHfcVUZH1rMWPYnzKVU8qSMA+49aFJR0he7ak3JW+HZCdKVZuVZw+CVKMKTvbnteTb66KxveKimlfYtA09jssP9IeToTK5LKWx6D+damr3tpDo0viK2O2/wBagjtio/gKgiYj8Bj8BXHn7bqErz7ZLqVj+8kCliT05IHpTWlmKpbSswSBi0cLfwM2NxAPrgU/bWcmlZNWh5NaJiWDTjRi53nTblV7z5nzST8nJI6gR6No/h230nWTcLNqWLucWwXeFGPLVy/b29c1H4iFprGk2ms6YZGWyIs7nzgPN2gDY77eOvf3rAubu7vJ/P1B2kmZQFdxjKjpt4HFLFc3cEU1vau3k3AH2iNRkMq8gkYOMetP2kXFxt7tuVae93T+8mOGnGcavPerzupJ3/dvm0kkrdtF6Hbaj4hi0zXbazu7eIW7wIv25V/fxFxjduOflHpiszQtOutL8ai2unMrMsskdw3WVGViHz6+vvXM3Vzc38gku3M8uAik8nA4VRirA1bVongY3LrNaKY4GbG+NSMFeRnpxzTdZSkm07RkpR+W6ZKwMoUnCDipVKTp1b31f2ZR6+qGR6Pq91O0EFlMXdiBuQqOT1LMAAPrW7rSXLXOmaJo7+dqGkQFpJIj8wcYLKuepAXp74rLm8QeIpY9k17MqOOCPk3D2KgHFULd7m3cXNozxyxnJmjyCueMlh6+9RzQV1HmfNu3o0r30NnTrTcZVHTXs0+SKvKLlJct5N20tpZHS3jSa5oF1qerWn2XUrBkRLoKY/ODEKVYHqR3/TFZfhywXUdViM2BaWoNxdMemyPnB+px+FR317r+poi35nmiTlF2ELn1wqgE+9RRf2rbRywwJNHHcrtmQIRvUZ+U8Z7mnKUXKLabS+JtayIp05xo1KanCDm3yKMrxpxdk1FvXu0dRa674Yn1me633hl1MfZZllCeRsbCAYHIA9c1yuoWMmmX8+ny9YXIU+qnlG/FSKq/Ljpj0HfNWLy4vbiYSaiztcBQuZBhto6ZyBSlU54+8rNO6a897l0sMqNS8JNwlBRlGbu7x+FryS0ID7Uu7gA8gdKQ880cjmoR0s0IMNC2JMPyFjPU4wRgY49KgkjeLcrqY3CnKkcj1H0qzLulZnK7ZmOSVGMDueBU7Wl7JY3NzIN0Ea5MrdieBtPqfStLX+RlzqOraSbtZ930XcwJOB7V6JrEfjB5LU6CSLP7NHnBiHz45/1hz0xXnbZwMc12ut6Z/bFxb3VnrFpBGtvHGY3n2kMAc8Ln1p0b8s7Xv7vwuzObG29pQcuSyVS7qQc49N0upThNw3hjXPtpzdm7UXBOM+YCu7px1Has3woMeI7AD++f/QWq7pUlmsGqeF9Ru44zO6tb34O6EyKR1bjg4HJ96n0zSrTw5drrGp6lbTC3DGC3tm3vI5BUYHGBzTs5Om1tH4m3tZ3dyXOMIYmm781W7pRjF2mpwSXL8/uLelDU2sfEY0XP283g8raVB+9zgvx0zVXxBbz3seiadqLRjxJM3l3TJt3CNm2oX2cdMY/Gqtpeg+G9aZplhvLm4SSOMNtc5YE7RkE456U/7d/bGkRXkkyR+ItHYPHLKwVriJTuAySNzD/PWqck48t224t26W5m/vsZqnUhWdSySjU5OZL31J01GN31hfcfrWuXGk3T6F4fxZWlphJJEUeZJIB8zMxH4e9OsruTxZp97p2qhX1C0hNxZ3oUB8J1RiMcH+tJfWWneKJv7X0u9hs7qVR9rsbptjBwMFlPcfQf4VGXsfC+nXcFvdx3+tXyeSXg+aOGM/e+boSfzzj8V73M23+616+7y9El3KSpeyhCnBrGJxu3F+0U7rmlKXbfrZo0YP8AhJG8LaN/wjefM/e/aNvl9N525838elX4Ch8TwbPLOrjT2/tDysbfPwuM44znP4YrmtUulHhrQ4La4Amj87zo43+ZctxvCnI9s0eDJYINVnNxMkAkt5FEsrBRubGPmY9aamuaEdXpDd6Ky6LuRLDydCtV0VnWSUY2nLmk1776pbpWJNVHjePT5TrTN9gJAlyYj3G0HYc9cVZ8NTWWg6curagm/wDtWYWkSntACRJIRg/LnqPYVnz+GrpEHmazZzIzqpRbjccMwXdhsDjOTV/VfFFxY3Y0zRPJbTrJFhjdkWQMygbmBPvxx6ZpL3Zc83JWVo8/vO7/AENJL2tJUKKhLmbnU9lF0Y8sbWTbvq3b7jLk0xtI8Uw6ec7Y7qJoWPeNnDIfy4re8Q2Ntr91fSaWuzWdOYpcW3GZ4hjEi9MsM4/T0qtPfQ6ymja3cSxx6ja3KQX0eQpKb9yyBSfuj19/asnVr6a18TXep6bKPMSYtHKhyrDjIyOCp6Gk+WMZdYSkmu6TT280OKrValOV+SvSpyi2/hc4ySal3UkWLFt3grU/X7VEOeoPyU3wWD/wktnj+7L/AOinrV1XUNHvvDF1cafsgu7yaOS6s9w3CUEBiF4JBxnI61keEJobfxDay3DrFEqybnchVGY2AyWwOtJpKpRV00rar/ENSlPC4yTg4Sk6nuPdPkSt5lnXNPtdTtpfEOiLgKxGp2Y+9E4PMgA6g9T+friPWCB4U0A/9fH/AKHVHS9VuNI1J7y3+eJmIuIP4ZYyTkHqM46Gul1RNE1P+wbSxnij0/zJpZlZ1Xy0JWRkYE/KTyoBqkozU3HSTXK493daomTqUJ0ITvOlTk6kam7UVCV4S8107ho8djp+m2mg6guLnxCrvI3eMEYgz6k9vQ1z1vqmu6DK2kwXBhWGYrJGFUgtnBPzAnmtPUvGmp/bpvsAhFtG2223RhiEXgEE+uM1X8RSWl/Pp+uWzp5l2qi8hBG5JY8KSy9QCOBn0om0o2hK0qemmnuvR69ddQowqc7eIppxxKc2m+dKoruOjXu+7p8jQ8Xa5rFrrF1Y21yY7Xy0Hl7VPDIC3JGec0l7p41M+F9OJ2xywHzCvXaoDNj8AazfGMsVxrtzNbyLLEyxhXQhlOEUHBGRVrUtUWy/4Ry9s3WaSzh/exowJHQMjYzgkZHNOUrzqKTbiraeXMr2JhSao4X2UVGpKEndK3v+zdnJ979xmqeJ76G7ksdEK2Gn2rGKJIlXLFDtLsWB64p80/8Awk+gXl1eRouraXtf7SgCmWJs5D49MH+nei90XTtZuZNS0XUraKO4JkltblvLeN25bjnjP/1s1DfT2GiaNNomn3C3t9espvrqL/Vqq8iNTzn049TSfPeTm/3dn10a+zyruVFUXGjGhBxxClByfK1ONn+8dST3TV/U272DTtV0/SdEuiINQksYpdPuj0L7QDEf97A+v165HhqC4tLvWrS7Qx3ENhOsiH/gPI9QexqDxLNDNHo32aZXeCyiVmjYEo69jtPDCtjTdcsdQ0y9lv2SLW4rKW381iF89GXKkZxubIAx1/OmnF1VeylFKz6NW2fmjNxqwwrsnKnVb5o9YS591/dfVdzF8KwR/a5tXuRm00qM3Df7Un/LNR755H0p/imOO6Nr4htV222pxgyL/dmQbXX9PzBq0uqf8I5oVla6Y8Mt/dkz3zcSBQfuow5wQCBj2PrSprDeIdKvtM1Z4YZ4lFxYvhYl3pnKDkDcc4H1NSlHk9k370lzf9vbpX9DVyq/WPrSj+6UvZb6+yvZvlt/NrfsQ+Jf+QfoX/Xr/wDE0mggf2Br4PIMUf8ANqu32nwa1p2kmHUrOBre3CSxzShWDHHGBnH41BaJb6Zpmu2Et3BLK8cXlNE4KyZySE6biO+KrlftFLpyrX/t0hVIvDKkruaqpuNndL2t7lnwjr2s3mpra3VyZLdYXIQqo+6Bt5Cg8VjP4m19pkle7ZzbyeZGpCgEjIwdoGQQSDU3g6eG21bzbmRYY/JkG+RgoyQMDJxzWIeWc+5xUe0mqUXzO/M+vTSxvHD0Xiay9lHl5IW91Wu+a9v1Ox8rQSv/AAmxU7Mc6dj5ftv19M89Pf2rlLy7udRupL27bdPKcn0A7KPYDgVrG4t/+EMFr5qfaftu8w7hv27fvbc5x71idhSqyuopWXMueVusvMeEp8rqSbcnCTowc+lOOyX+YlLSdaDWR1nReYbuQLawLEImALEnnAPysOAc03UG1QW1zFdRskKgAwkHavQgjtTl1R7Nbie1BDXJ3OjdPqoHQmqd9qFzdwy/a2IkwAFPbGMDH9a6G1Z66votrHJGE3Je7HkVrXbcr6XMYY7UhVRyaMGpraSGK6gluV8y3SRGlT1QMCw/EVznY20m0r2V7Ld+QpsL0QLctayi2PImMbBMHodxGKhxg4A+YdRjkfhW9fQahLeTX51GKWwlcMGW4A3RFhtQRBgwwOMY4qxKumN+8gEKqrXoluRMRMzYk8kHL5YMMc45rT2e6Tat36+aOX600k2lK9/gvaLte0r9ehzG4EgnqO9IdpIPeuoWx0gS2sdxBbIxt3kZopspJcHBSJg03AVc5yRlqgeDQ1JiEKL5r3ALNKS0QSJXjClHKYMmcZznpR7J90NYyDekJ7N6W2V/PyOfEZkDMqlggy5AJ2jplsdBk0ABQGx8p6N2NdK507T7eW4t4oMTWW17MyF2ZxJD99kkOQeWGMHrkcVIthpj+dHZpHciL7RLDbvMRGvFvtJIdcD5mGc84o9k+6uL66t3CSjeyenTe+tlr8jlgBnI6mlkRlYxzKUdfvIwwQfQg9Kv6tZQ21ws9mVNlI+xdr7wsqKhlQHqVVmwCeorZvTost9LLOkNw08l0zzGRgQIo0eELscD5myOnNJU27q6TTS121NJYpLkkoylGcZPTdOPR/icqAtPAwuUGQOpHb610MMOgk28jwQn7VJbLNEZXAhWWNjMVw+RhgPvZwafa22l3SRrHGEe5Eay2sMjZO252E4ZicmMbjn601SfdESxkd3TmkrXbStrv16anMkgnPc8UowBj8K6PVIdK06OZxYRmaPykhXdIqS7vN8yWMeYWZRhRnPWpxZaTA8BEdpLO8U8ZTzT5TSBFeFiTKSM5IySPoKPYu9uZab797B9djyqXs52lfl26K/c5YrsYMwwT0+nrSuVcYroVt7GT7qQXV2kcC+RPOVjVCG84o+8ZKkAY3cDtSTQaBHHLBbhHDRXUkdyXbzFaJj5KgbgvIGORkihUnZ6q3mL63Fte5Ny8krd777fmc+pC5BpuVGSO/WtzTrOwuNHeW68kXGd0beZtlG2RAyuGcDBQnAC++anMGhzSlooYUkje5jt7cysI5THs8gysz5GctzkA4oVOTS1Wuqv5lSxUFKS5JvlbjJpK2n6MwfJuGbyxE5lxu8sKd23G4NtxnG3n6VGiMQ0iKSgwHcDKjPTce2a6VrtYPFLXUckcbR2o2sjBo1dbUKEViWBwwx1NLbvpl9ZzTxNFb3F5NAt3YysUjDqWLSIQQdjZzgdDx0xTdJNu0tU2nfyRn9bmlFunpKMJXWtnJ6p+iWjOcG3btH4AU0rsJ4we4PWumuLbS4xcJaRW5cm2lXdLgxoVImMZEp5Vx03Hr9KSe20iTzpB5UlsxuGuLtpj56SBn8pY03fMCAvO05yeafsm+quhLGJaqE7P0vqk/67s5chetSLG+zzFRjGcjfg7cjkjPTgV0Rt9GnnaOCO3TyJVWMvI22VDCzsWzIMneMDBAycGpLhdNtorm1hlQWyvcyQxrJnhoYtq5ViSCcjGTU+xfdW2uu5bxq0Spzu9Wmuny6nLjHUd+af5TlfN2ExqcF8fKCeQCemTiulmttGknvZ5baJLS0RLm3a2cssqEFBDJhztLsR6Hg1n2EL3uhXVtFJEk/2mKQRySLH8oSQEr5hGcEij2Tva6d02reQ1i0483K4pOEZOVrLn812W5kjAPHU0jYOP0rpvsGjCzt0ufISd2WF54pM7RLGSsrAyHdskA3HaB17VQ1lNDjtEk0nLSzvjaxJMSw5RjyT/rThhmiVJpXutFffUKeKjOaioT1fKnb3fmzHKgHDjDHnnilUbmVFGXP3VHJJPYCumEeiO8SzCKYzMkckrytujT7OhJUhwBiTjn6VR0T7ObSXekJuo7iF1lmbY6xAne0eWUHBA9etL2Tulda3/Af1q8JS5JJx5dHpfmdr+iMhwVyjghlOGU8EEdiDT4YZ7mQRW0TzSnkRxqWbA6nCgmulVNEvbxriWOJZme6CxByElZWQxO5eRcFgzEfMAaraabODXr5IdsVs0EyRRtKFGWUfuxMCQOeAcmqdGzXvKzly6bmf1y8Z2pyU4Q57S2ve1jEntbm3b/SYXhP3f3ileeDj5gOcEUx1kibZKhRwAdrAg4PIOD6jmty4tvt9j/Z9vJDDcW9y0zRS3CsPLkRAGWZjhsFTkZyKoa7PDc6pLJA4kjVIohIOjGONI2K+2VOKU4WV79revX7jSlXc5KLSvaTlbpa3L/4FcoCjGeaUCk747VnY3ubUqLMVlQM6g4EY43DvkjpVedbSeGSaBGjWNSGjzuKtk4LE4PNSDV7jTnc2cagk7kJBO1T6Z6cetTXN9ps9ncPGhW+uE3OM/KcnvgD5hitvdd9Vfqn+hh+8i17rtok0++91+pgLz1oNPSGdgNkbN9BQY5AcFDx2xWNjo5kRhRTgE6+lP8uXBPltgdTg4GemadHZXswBht5JNwyu1ScgcE0WDmVrt2XqQ4XnApMCpzaXattaBwwGSCD09ajEU2ceW35Ggd10a+8YABUkUskAkELbRMnlyj+8mQ2OfcCl+zzg7fKbI6jBppilU4KHP0o1QOz0dmuwg4AXPA6CkwP8+1PEMzAFY2IPQgHtT0sr2RWaO3kdU++QpOM9M0WYcyW7S9WQ4H51NbzyW8y3ELGOZDlHHbtQlpeOAY4HYHoQpNOFhfnpbSH/AICaFdaroKTg002tdHdrYLq7uL2RXuX3GNdkYACqq5yQqqAByc9Kr7RVn+z9R/59ZfT7ppTpmphS5tJQq/eO08UO7d3dtijKnFKKcYpaJJpIq4FLgVd/sXWuD9gnweR8hoGia2emnz/98GjlfZ/cHtqX/PyH/gSKWATmjAq2+k6tF/rbKZPqhFQm2ugcNC4Ppg0rPsxqcXtJNeTTIwPypWAOM07ypl5KMPqKcLS8YZWByPUKafS1gur3urEOBRgA8VJHb3E0nlQxM8h/gUEn34qVdN1N2ZUtJWZfvAIeP0pWfYHOK3kl11aRWwKUKPyq62ia0mN9hMuemUNV2tbqNikkTKw6gjkU7Pqn9wlUhL4Zxfo0xFnlW3a1VsW7sJHT1ZQQpJ68ZNRnmnGORQCVIB6UFHAyVOPWi7/Qdl0tq7vzfcZgUuMcilKuP4TRtbpg0hiYFBwetG1jzg0bWPQUALnjGKD0AowRwaNp709RaCYFHbApdrYJAJA6mkJI5I4pAWboAOCBtyq5HAOcDPAqOOJpASuMDkgn+VTmIoN20PEQCSOSPfPao/JkDk46cgDnI9RitLGd9LXIRJIrHDHGMEH8uacCA37sbWPXPT8qixz15NCkjOOcd6g16F+1klgkj2OPKYgtn9eOtacMMNxL+4Ikmz8seCcZ6bgOn51gK2W3N8wHapYJpY3zAzRuOjKSM9+SCK0jO3oYTpuWqdnb5fM3bmO3gkWO7jaXDAOFbCZ7gADtTobh7O4JICQyKV8uJifl/wBkg5BPB6020vbS7QwX0gScjCA5wDnIbcR1x71He2yWLny38125jXPzA+pFaf3l/XqYJa+zmndq2t7PzXYJL+OJPLkjBgZcRpk7+TksW7/SmJq+bM2gjCq33XwC2Dxg8DjtVGVJpeT+8fPB/Uj0FLaRwRzhb5js/ur19evSo5pX0221NvZU+XVXa96y11XkTwKzMVXJZvvRr0Poc84qeSFbRkUgC5bGM5PB42kHjpUsO1nWKH5QwO3GOR1/MVFdRq6sCT5q/dY9MemKq1l3I5m5W2XVdSa3RwxjUb2PAUdm/lz2xUsL3VqF6q2SSMenUH2Gao2LymZEk4TP3s4C5759PatdnZGzJ+83HG/sRz94+4qo7X2M6ukrNKSauTWwLv5sC4SQ5dM8I3cY9Ca1ERowcYLEYHcDP0qpbCO1CzI+Y5OHT39atRu85LEAFvuqDWsV95wVW2/7q6v9R0Kjenm4Plktyep9zz+Fa8UCtG0wXDyfe245596y4pYg4t5V2liRuOO3b86miuxbO0KnccncDxx6/WrjZbnLVjKW2j38mjThllBk87aIVIEUgP3h3yOxzUdxeFVLQkHHT61lX07xR77Yl8fdA7exqtDqaSKsZ+WZeTGe/quf5U3PoTHDN+/a66r/ADQ+bVRcubeYgOpOOx5HG31rCvVCTksx3HGCOoHXIq1exyahcIbSInHy/L95WBOQT2IqxaaHdXMhju2ERA3xocF891bHHTFZO8nbfzPQpulRipOShprHqvkUbXT4ruTYsfmSEZCnJVuBzntWzp2jTRO3mjzDERhMgZye5GeBWha6bFYwE3DBIgBlFznPT5mXk/QU2+1zTbS3doJkaYj5UTqSPlGTVxppay0OapiatVuFJOUXonZvX16BH4fs47s3kbGAtnzIk4BY98nJB+nWsXxDrV3ZQomixqkKOQ52En0zz3yDUM3iCW+heCdwmMkSJ8oHsM/MTiqYl84GJ0Pkoo+UDAZyPvOO5xxUymrNQ0v1RtRw9RTU8R+85dFGWqt+pVsdevhZXP2u5M0jMBFC/PHJZhjpiq0Wbr5gxLc7yTz+AqrqEKJMHRhvfmRQMYPPb0p9ldqqlZVAK8AKOeh5J9Oma5+Z3UZO9uvc9RU4pOdOKTlrZK1ugjoRJ5a59QGGfrUSxLg7iQ3ULjNXWKyx+duCk8BRkkH0PHT8aiEUjJ5iKSOg44JA56UmilL5Pb5lZkyDjJA7n1pdoQA4BzjawPT1oME3QjA657fmas2uiahOQyxtsbByePlJ25z0z3GTU2d9EynOMVeUkl5sp7/mwBjP60xmX059s1tahoDaNHHcXUwb5h8o6cclRgHnHrxWvaW/hadlltJVaVsPsJKuGHUYOP8ACrVOT0dk97Mxli6aipxUqkXdKUE2rrucrb2Vxc5aOJzAePMCkgH6ipf7PcOVmGxQCA7H5QemOua6YXmjWCyKJQCzEiLJwpyRtCr90HrxWff63p+7ctutxIuNrc4x6EkAmn7OKWslciOIqzl7tN8vR7fmZa6ahdWeTEGNrOc43emOO9WJ5LG2EbLtkKcFMDkDHXIz1HftWffajc3shLnZH0SMADA7DI61UC5NQ5RXwq/mzdU5Ss5yt/dX+ZotcSyuZrdPJQgjywPkKnqDjnBxUKSyx7VjIVlYlCvUfnUA4HXFITjkcHqKXMVyJadBqwFl8w4C5IGT1I6imZweM1qTyR3O3yoFjxj5RwA2MZ+lUclZv3vyMP4hyM+pzmpcbP8AUuMm1qrPsR4O3OMUbioGOvrSgSEkkcZ5NIysBnoB09aAVmTRzKC3mjcHGPp7/hU8U8aSeWz/ACMeJCclaoDvmnbV2+9Ck0NxTNyBUtXOAXifgP3I/wAM066s4T88colZvvxjlh7rjg1Tgu5bdshcwFQrxPztBwARnlTwTUzMJIgIcRlDuEg+99cjsfStU01b8DncZKSd/V9/Uswj7OitC+4ryJcZx9QcU0RG4fzEOF/ik7cjkEU+K2a6Um32xug/eQMeG7h09fQinWkbRljIxiVx0ADEEfwlWI/nVJbdjNyS5nf3lv3ImjMS+WQZMfdI4HX7vf8AI1fhbe4aLBUY3rjO0+hFU/PAyDgODtKnkMRxlTxS263MRaSJGTeP9YcZwevHcU0TNNrXR9L7O5pTzHiRVByRley+p4qRLuS5yIDt7BgOnHBHIqkiTOhdF3S8JgdsnJyc45rYtNPMEJkZgZRyYkGR8vOCeM5+lWrt6HLUcIR11leyGPHPc/cUI6r8z/w47nJ6ZpJlARJYyVMbDefb+7k9qfdyNcWpkSIuR8rIMjbjPB6YzU2lW810fJu0QHHzqueYzxgnkZGaq13buYuXLDndkovVdfMjF5vVoo/nZRuYf3kHUj3pljZSi4SVyXiJ+QqPmKkdCcYGM1ZgtNI0i63yz+ZOSRGozjB7OeRRfa5KmY7QBY8cFBnB9+1O3WTtbotSeaTbjRi+WS+Ofu/caskNpYssrYU5+RegzjqcdT9az7vxImTFZLmUcFnBwPy4/Wsi4muHhEsspVn4O4kkH2HvVPZLMQ7L5RXqWIGfQ460Oo9oqwUsJD4qr52tN9P+COv7m8up8zTOFK5kRGO3CjAH4mqVtbGRWV1AdSTuYkgenTtxUs9wfmMrKxyAQoxx25qtLO6McZCE4Oc9/XPpWMnd6u56NODUbRSjtttoSm0eNmdyuxjg7iFwPoM9+9OiuI0QK7YPPBOWY9hk8cVVgt7nUpfLgUuwHzAHOBnGeccdK2bTwjNMrtdSBZATtbOVXH8yaEm/hVwqTpQX72aT7Lf7jAeAzl3K8nJOf8Tz1qjI2CojAVoxgyLkbj7mu10/RQtww84NLBjz4DxkDndjAyD15qp4strBEWe3QxPMdrQooRSwGdzce/brSlSfK5bNBTxkHVjSSck9mtl6nOaa6vc/6QP3J/1hxnaM8FVGOe1dVBoyzRsWw1lckPFt+Uw7cgmQAeh9etctBEkd1H5hUofkkRm2bcg8sRnIB5rq9LvbWCxmhF2JvKwzRgENj6Hg5oopbSFjXPR02+my0338mXntLAKluGT7PAcwySgEHuRg43dcVmXfiK3tNxtP3mGK47bTyQAQe461kTX0uo3zCTKw4IjhP8IHXHucUklikkQ8lgw6KV6++c1bn/IttLmcMNGNvbScr68vTXe77kc2pahqSyEyYiKhHi4K49SDnn3FZLQS2zhgCrKcq6/zyKt2rNZzPDKDjuDxweh5q2WgOUDbo8YJJ9e351i1z6t+8jui1T0jFKD2t2MjezMWc5ZuSTz+NOztAC9uoNSfZfmIzjn5T149KY6MuQVIFZ2a3Nbp7DWfCkEZDdG9PpSIOfw609Y2A3Hj1U+/cUFwOFGMdff3o9Q9CNuDyaljhyu5+V9AeR7ioWYtyR7Uod8bdx20K1wd7F3IdCTlSOFwOv15FRKry8nDYH+RVkQOWBIKgnCnHB9/SmxBEd4ioJHIZT3q2tVcjmVnbUiAdhmRNyRnBUfe+uarSrjDA/K3Ix29jV5TmQ+YAAf7tQ3axxsJCB82fkXpg9s88iiS0CL19exVyRzRvG0qe54pnU8dKSszWxqWk1qYs3Ee+SM5ycjjpnIzn6GrCzQyQIibV2nltwDNnphTwevascEEdSF/iHrSqxIC8bR69hVKduhm6abvd73OhW9s7cRofllCkM3Vt3UEDtT4pJbpiyDyIz/rCOreuPT1rGs4IppSrSKrMu6MNznHON3QH611+gaSrBheHOSGWBTkMPViOv4VtDmlZWsjkxDp0YuTbcvPXfsjMTTvMciCLzM9ZCMgY7lu1W47VopIkmYu27DKDxtPBBJ611Mr21hiFEBLcJEowB9e1YVyY5LgYfBzuCxjc2TkYJ6DPvWrgo+vY4oYmdW+lo20b3ZoWOnJIzR7doyC5x8vvgetXxDbxtjBEmeMN83HB5HXiqttqC28LC5UqpPRzg7emcVS1bxEsCqumeWGz80jYJGeuO2fxrRcqVzkcK9WpypOz0Tv7vzZsXYsrQm5u5SsePmjJzk++OT7VzWoeIRNm0sv3Fp/EW4dgfTvz9aywLu7mlmZ2Zjw7SdB69enbHFEGnlrhV8xXRgGbjnA6r9fpWcqjfwqy79Tso4SnT1qy55RV0vsr5dyURyXEuFVggHI7fLyCCaePOjkVAwCn7x7H0H1q1F5VnmR0Zoc43ZwQO3WidEky1sQ8Z6AdQT6j+tTb7zT2mtre70fQrFjJIRs3lRywbOOew/ShbedmZY1aRhklVXO0j1rbs/D8SYuZiH2gEbs4BPJxjrzWxBawRruTkscsqjarH6CrVNvfQ56mMhDSC5raeVzgZNOv5nW3ETAytgMeg9j371t6d4ejJaO/wD3u3Ksr5590A5Jrcv9T0yzwss8aTAHbGMEg9ydvSq0XiDSJFZhKqMmTxklu3GAPWmqcU9XfyZM8ViKkFyU3Fd4p3v3TJNOsLKwjktrEqy53O3dT2BPWpp9SstPmWKc/wCsHU8HPHGDzjmuYuvGEsylNOi8knAJZQWb3+XoKyJWmvblWuJC7qcNIewHPAPQZodSMVaOv5FQwNSo3Ku3FPVq95N92dRqfiaAbl0+NJXIw857AfwkLzXOaprlxqUSxyxphDg7RzgdOT0qKIQMXZlPmdIkY4B3cbjj0HOKrKiGZoyTnkYH8j7VlOcpeSfRHbQw1GltG7jrzPcyyhBLPzj8/ar9mrpHvGCEPz45Zs8jA64FR3aDEYHDR5GT3B6DA96upCUQvki5Kk4T+4eobHTNYxjaXodk53gvMjePbeLLFkKefofTB/rVua9jigjRYwrbs/KeMH+//tVHFE8kBRspGoJQ9Pm6gNnn1qmxCMVOSpb5vUj396u9te5nZTaT15SW5Yzzec2CCoG5Rjgfn0qoRtOFIIHTHrUsbOQYYkZ8fdxnP44prQSKu5iqqeTyD3wal6lx00+SRGkrbwMZ9APWl3SFuB8wzkfT19KVCjSGOJd7twrHoPqasLp05VpbuQRRDgjOBj15649qSv019BuUVvp67/cVZpUzsYY74Bzj2z3qJcO21Bk9s1bMEUGFWL7SXHD8hMDnIJ71AxnBBAAU9F7498c0mn1/AqLXT8SMwzbd2fl754/SkMZQ/vOFPQj+lLuJPzsqnrkfyppaNSSpLemaWn/Dj1Nv7LdXW6KMb44sEgcbVPTJ6Y471WgtJIGMsjskmMxoF6g9iT3NXLa6aOb7XNE8c6/K8Zzsm242b88YqSSS7vEADRxr8xCxkKAOuCBk1tZPXqcvPNe7ooaXf5+pR2TbHEMJCr85XILZ6H86pXUxnKBiNmM4X175HatRZ2tIPtCKswjJ8xgOuRgKc9Vz3rHuZoppPOjQIsnJVfug98e1RPRb/I1p3bfu6LZ+ZFIF6j8h6ULEVZWmG2Pg85G4f7OPX1pu4BgfT8DRhmG926Y6nk/SsjfWwuNzlYslc/KTwcds4oIIJVxhhwRSDgEj6EGkzk8/jQMntyMlVJEnVGHYj1Heum/t/TIbJIYUmjuCMyzI2xA/TK7TkjPrXKK7Idy/Tn3qRZXCY4aPOQhHGfr1q4Tcb26mVWhGrbmv7rvZO1/U9BtVvbuyhnuX8mAgB5nOXb1KHtmpLl7JF8q2l2xc/MDyTwcsepPvXNaFLJcxypJMXlcgvG3IQKMAgH+lbiWULIwZQ6A7tnQHviuqMuaKaW/VnkVaSp1GpS0T0jFWWvr1Enu5Zo0iaGIxREAEE78Do3uarx2sE7NIHEKMMsjDncCfm2YzV4+SGT5QueFAznPfn6moZ7YBZJLdQCoz8nLE9zjocdKGu+oRkkrRvC/XpqZ2qW0RsA0bO7KQdxOAQfVRV3SLSTyo2t1Bm259T/8AWzTdNiZHaC8hYz5Lpbxc5Hdn7KvOMGtWws7t74y3H+jwLHmK3UfIuTwXJ6kYNKMbtP5WCtW5acoXWl5XfW/RLqQLpV5qMwS9Ro41OXXgYHP3ceta9rpljbr+5hKbPlJfq3ue9TzXcUQadnVYkGHf6d81ymp+IpriaUW0hNpHjBUDlTwW9eDWrUIavVnJD6xiHyx9yCWyul/wWdYXihBUtuJzjeQoA/HHFcrrXiOeWNrWwJSQPiWYDC+wU/1rnJvOvpC/mySyJkByTkqeQT/KljWRFUHKow2kn7wz3I46VnKs3olbzO6jgKdNqc5KpJa2ask/1IHLNmWXLuQQCTk5/wDrVLHAVhG4hXfGFPUr15FT3MO9CQQrcrIeByOh6HrUkXlTLGl2uGXCuy9WHT8u9ZW1O1zXKmlp2XS3kN0uOFJneU852oo9x3NWbuIPJiMr0I9Bk+o561DHbrEXT7qoRsYnoTkgnr2pDIyHbN99W3cdDwcfrTWisQ/enzJ9Nix9mh+QySrGqsIzIcnLdRgDNRXFlJBJNPdAZc5XaCCe+dvGBipvtiqkfkqqLG+/BHJZRwRntzVK9upLhxLvLyMP3gPcnruPrkdqbtYiPPzK7snda7/0xxgglCQSskbnOXYgbQwyMnpxjiqaXhhRLS2GZstvkbo2cnC5PTFPitnnydpLfxr3IzgZ9qupZ2UMi/bpFjwAyJzg54+9jGfYVOr208zVyjHRty68q11KyXk7EvIAABwqKc5zwRj0pjfaLqRnVSxY7QMYOffHWuiWJYZljtbUIEIDzPhcjrlRkk+wovJDBEzL+6LZ8uRkAGeSO+SeKrkdtWYrELmXLC19rv8ARHNRw6nE+6NWjVyUYjhiONwweeamTSl2lpiEywRGc87jyMouSeOK331G00+Jbm4ISd0BYZ3M2fRDnArnrnV4OfsUBRmO8M5BIJ7gjn8zUuMYrV362ZpCpVqN8sOVbcy628ydoo1h8u1ZYpo+GaX5dw77SMjIPrVK8e2iWNUbzZCPnHVFPcD1OTWfK5kw0jl365JpDsIAydw7np7Vm5rZI6I0mmm5N/137D5JHY8u2Ow6Y/CmNJIRt35X0pABuwOT3P8AhSMpBIPUdai7NbIb3oo/Wg0hnS6hdxzQQmKVuUHLfeA6Yx6VlCINIChPPC7uAOeelWrfSLy8ZRaxGUE4Ljpn+IDPpXT6LY22niP+1E8lXk2wwygHfKOAVOSSPTgV0qLnLt5nBOtTw9NqL55fyK3N9xjabo99LuKq2xOkbAgN26nAIrbvvCXn2iCB47WVjl0YZBOOQvoTV/Wdfs7WNYbdkeZs8ZIVcdeVHXPQVyl74gubhlIXzduNm/PynGMKqnH51o4046P3jkhPF12qkf3STurq9/k9zVj8H6XNbFGEiXkS7ncuFV2bPA4wAD0/WsdtB08QSG8uVivoVYskZBjIGBGVwOffvVaa81C6Qq0shUdV3HjPXp2qoIpXAZhtA4Hv/k1lL2eloHXSpV1fnrvV3VtWvLXo+xHc2VtEyiKcurDhypxk87eM/SqbIyAFuN2dvf25x0q5ItyWMQA54C+/bGailtp8tJIqrg/ONyhvrjPtWLXZHbF2SvK/myv+FOA3YXn2A70gAJyM47mrdpZTXMqi2ywY4J6MOMnH4VKVypNJXbsu7L+h26SymWRmSLlRszneuOp9DXUWzHBiySwPXoST2/KsWziIVksIt0X3TIxwqkZ3Ak8A89xmtnSbPaFlQyT3ROFiUFY055ZmYAYXPHrXVTVkl955WLmnzSb7JLt69vmWv7MWKKa5mdmYKCIkI3LnIywOadpFrczw7yhtYFJ8uMHG4nqzE5JH5VowWa2kjtKwkkb70knTHsvNVtW1m2sQ5lmGPurCpBYn0x2rflS1elt/+HPOVSpUbpw99ytaVtl2S/UtmNYYGEbBZDktIo9+ig5/WqNxrqKjw5UTrx5TEbm/AHgGucvNVv7x/MSYxwAcxxnB246FuvNZsFpHNA1wVb923Drncw9DxniolVtpE6qWBVuatK7uttWm+jNKSaW9kKuzNbvlSpPA65UDkd+KZbWcX2aTyiDtbawI5x0BPtUMJkVNicSBsoG5Ep5ZccDbx1JNXBEn2qK6iykN3GRdAcEFvVRnkHpWe+r1OmTUfdWi3VvLv6laKEiFkhX9/Hnp12nPI/AUITPcIXwHZTG7NwD3BH1qc2t1p9wLhJVMTfK23IkK9csTkAnNQTRYZmAJycjnk46r7belFv8AhilJNuzumtJdb9UVpFW1R1fJaX7pOSCvbPTBqs0k0Iw5xuHBB7H2FbToDLtmRhald4lYAgYxlSfWqImmkuAI4onRQ2xs8cDgtvOePak0XCppqr9W29PIdHJEoikuy2wZ3r0zgYB55qCW6jWTckfmBSdpPTHv61DDZ3OpPxulYfKcdFHQAY7V0Vp4buIolechMAgsRxn1I6mhc0tEvmTOpSpfHLV/ZTMVIZpo2eTKQkfeHtz0Nalhoj3IS6hfy7dh/r34J/D+tbUUGnNGE2CaRAdxkBWMN0zsAGQexqtqepWyJi8cSlB+6sYflAbHViD2rRQS1bOSWInUfLTi1r26eS/zEtorG3tZ5LI+dcKwjkkk/wBXljjewHJxmsvVdTtJnWO4gS7ntmHlSgkRg9/lHX2qhPfXN1GYjiC2Of3K+o6EnqfxqgygYC8MBkknH4c1LmrWSVvwOinh2pOU25SvprqvmvyJb26muWDOzbj8xPQA9AVAqNr68dPKmkZ0Jyu75mHGOCaHmU/LjgceuelMPluoILEjgg9voRWbbvudcYqyTilbbTYrOQxLNubbxuPJx9aYxA4U8dzTyBuZScKec/0NIEBkWODMpI5wpHJ6g/Ssnc2VkR45OOcd6Mrg9c1eOkXo+Vk2gAN1HQ9OlOOkwImZrxYpMZEZRicdM/KDRyy7C9rD+a/pr+RnFvlC44HQ96CSRj071eNhAzKsMpk3ff8Al2Ff++yM9c8U2W2toMoZC7AlQOgyPXANHLIOeOyvf0KOc0oV2OApJPantIzMQFC7f7o9O9DbiFYZHHTP6ilYq56Lea7Z6dI1nYlVZcHgfeJyeDiuZ1TXdR1SQrI2yFBhY8YxnGS3qeKqPZ3V3GbsPvAXBXIBHP3R9PaqyPsIWRWEvYknPoOtdEqknp8MThoYSjD3ladRaOT1d+rFjVmGHbaD93POT6etWDmFdoOM8g4yTj0qvK9wJN8i5x94kf5xVq08+9Lx28e8KC0h4woA/vHpUp6+ZvLRXdrbvsRxlySAc8c9uvtUzo4UHII9QcYPpT4YY0YmZix6IMg4PtnrTwIpZlEQOxuHY9sdTk+lCTJclfRaLrYrxESnaWAJGVJHzE+ntjr+FULwmSZiyBX4B5wMD29+taLSW63cUMQaVmbAlRTwx6DGDnkZ4pdc0++tmVioYyr5khi+bCjj5mHFTJXi/LexUZpTinpzr3U9DIMOADIQqfxDn644z1rf0S3m3SqRKm2PDRAZ+TgjDL3w3TtWJdQyRxRElWWRdysDz9CTxn0rtPCEn2LSBczLvEjMsIH8WPvb+O3QZ7UUo3nbayvcjGVHGg5R95t8qXdlm10qdHgM0YhtATM8Yb7zDgeae/r3rRvLi5mcLp8qW9uyk3F0y/MgHGFBwP8A69ZV5rCrKwkPLDBiXBJ9NxPQD3rHF+bhZYEkMMLnKxtk4yeSG9Oa6eZR0X/BPMVCpVanOystNLx1626s2dQ1ptgitmMiKhQygfM2O4z61ypiXdIAu4yZIz1B9DnpWwxDbIbIkoo+ds9ffp6+lZ81oDOBbnIOV2SHBBPOe2Oe9ZzbZ2YaMKaaWl9W3v8APsRWK3DsLRUBVx8iZwz4/hXnqc961LWG2kMj2zPBHaqGfaThnPGwqw4x3quS1quyQ4XOWIIYgdfve3rTxPMjbyw24+SNRkezMB3pLTcqpzSu1ontbr39TUWVJQFCjziP3iAYBHtnpiosRCJ0jyADneeRkY4quoeWNGLEDflGyAcHjvUcV5tvZLCVRHMpOFyOfbjOTV3MOTfl1tq16FyeQwKoviE3AHg++RwOfSsifUvNYEIF3HDyKOW57nntVtLKW/uMyIxk+6D12g45A6knHetGLQDCRNOEtYVyqCQ53E4wdgPP0zStKW33jVSjS+N3lvZbfJGGkGoSQiQK0kWSQrHGc8Agdc1vWXh+1SISaqv2cAbuTjdxkjHU4Aq/ZqLdfNYCR0VsXb5WNcnA2x8jjFY+oa5CuUO2/kX7ssiDap9EU55J55qlGK1k7+TMpVa1ZuFJcqT1cd/8vvNuG5t7WMJZwRWlicr5rcEMBlTjv+dZd3rdpaN5pme/uWGSo4jHOAQvRc/U1jXt9cXcP+ks0jhsqR0QDjp05rOPmRIsj5QSHAz3HGKTqW0W35fI0pYKPxTd291ff1k9TUutV1S9kByIFxxtPO3OQM1TkBLEv8zMASMdB7Huat/ZYGsGnM/7w52R+uMDrn0Jqnb+ZOfs9qA0jkcKDkY53Z6dR3qZN9ep0U+VJ8qUYx0elvxYT/uLdBIVJfkbcFgOxbGcVFKz3b5VNzbR8iDtjjp6VtL4ft7OMXWqZZANwiUElieue5Iq+BdoEPhmG38pVDTB8GTLYIAPY49aXI3vou27+4l4mC+D3nd+/J8sF5XObtNJnll8mcrbSFQyrMdmQeBgsMVpDww/76KS7iRiA4jHzZA7lhjjntV29ubK4Bg1tTHOi5feS+8E5HlMMYx6Vnx6vp0DFbZS0aAmNpmZ87h8wC+/vT5ILfXzvZ/cT7XEVNYpxfZRTj5NSZHNpGmacQtxvldlymSFjOep9cDvSi7WLTwbO1COvKyKMRsO53etU9Q8QLcIkawABezKu332rjjP1rMuNSu7lQjHYgAGxeB+VQ5Qj8Nvkrm0KVWaXtb3vd3emnki9NqC+YsjTF3JBk2rjp0Usc0yTVIi3mCJS4XCmTDHHpwKysHHSnEY5zkVn7SR0qjBfl2LAvSM7YlUHBPGc49znH4UxrrcMbBuznd3z7mo/bGDTSeCO9LmZXKuwvmPk4OM+lMyTwD+FHXNIOuaQzckld3EcU2c87V7HpyOnSq0ynflm3HOAx6j6GpSuEd4wBIBnPTOeOB7VnLK+/BOc9R1rSUu5lCOjt0+8uvhgyg7sAZJ9/Sp4LYyhdjhRjBXpn64xnNVElCpul6H7vYnHUfjVuz1fT7Zw09rJKqkENnBxwOmcnFNNX1diZKai+VOTXb/AIJetrWWNlUJ5rSD7pGU4zjpznNa6aMLmbzLgvbGUhSE67sdPmGB0xmtA6toj2AurRkY7QwhBwQM5+Zex4PWsrU9dmS4jhRGtVO3de4yrITnKenB681tyxitXdeR5vtK9WVowcHqm5aPTyNC20Wxgvi1tcebMih90hyYxn5hkYA3BsdM1ZvZoRC1parEyDP7txuyM8qnOPm6c1iX2ttZ2ypYL9oJ6O/vzlscsxzWPLqt6/WQRBudkagEHr1xn9abnCOiW+4oYWtVanOV7aLm307pHSRLELM6XcQIoSPdtIQHB+VsMG4ZRyTWNd3aWsEdpphEdrHySmSSx6nJ56fnWck9xJGq+b5knzDceWKsc7SfTNOVHDjzMhY/vqDg4PHGazc77K3S/kdcMPyNuUr683L0v3sy2ylY28smR5RjbgKcHqQeTnAqtDA8cmduZYwG8psdz39eMVqJL9p2o6qgjVAHCgSO2PmJbjA9KihhWaVp1baFYgSOCv6Hv+HNDWw1NpNNW7/oJa3JjmbDqt0c+QjcRuT8u3OMAUy9ee3L2dyYnlfJlaMDaDnkD1I9aUWVm9vJJ5peSFsOCCrIzEgBScenY1dtLUSRo7W+5I8CNepOeWz6Z609dvuIcoRfNulo01Z3W1m+hnpbB1WSMM7DghxuGew2kj8KtpDPaSCW6U/vDlITg7e+W29ORWu2leZAI48QROyuJC/IZGyMfj61qWlnapK8rASSE7nlcYznoFHsatU3/WxzVMZFJ/a3Vlv9+yMm00ie9zc3rmG13B1QcFjjrjjAqYaNonm/2gFkmmiwV5IG/nHCjrzVu9CQJLcXconiiBeGPlSWP8GVIBH1rnG1jV7zf5siwxA/IFwqgYB21TUY7q789TKn7ateUZ8kVo7PlVn0XV+ZvXMyW8QVWSzg6yBWxJk/e+7kms+51e2lhYW7fOg2+ZKM447Z9fash5VYyGcs0i4w2OueTSSBYFDMivtwyHqMnJHBPb1qXN9DaGGirc15O915/fuJeX93NEBIzNaxnBVeE9tw+tVHCiLzGOxmXcinkFenB/OpYpJb3z9w8sSAko/CggdR0pbRWumS0SMXB5U3AyEx/dHH4dKzbv59jsSUE9FG2srdvyK1vkyqspCqxHmO2cDH/wBatB7MXE0caZlt2PFywO3/AHR9fpWlpXhxpXMk53JxgnA6cFdpBzz3rZkh0jScNcyDeeRFuyD25B5wKuNNta6LuzlrYyCny07zlbaK6mPHoFu0P2WJGI4Yvu+56gtzmtjStMstOjaO2hWSTljIOSR9Tj9KW7njksy9zcLZWT8xvCfnJyCMHkc+wrnrnxPM0ZstGjMcMYCPdPguV6Agepq7QhZv5f8AARzL6xiIuKbtf3ru0V6vr6IS/wBdnkuTNpa/KpKjePMJfGCADyBxxVKa8ihhZ7W3mjuGJM028ruLc5cJwefeq9zDFOoRQDOF3Eoef9rOO9Uk+QtGsjQqAPl5YE9856ZrKU5X/I9KnQpqKSVraPfVeb6kUtzLcTGW7fc3fjGMcYApky24jEiSkljyuOlTPEcNwCzDhxzznr1qo8OwAHmsZX6636nXG2iWiXRbD5GgjbbGRJj/AJaHv7YPpUDNliT1PXNKQM57j0ppY569ahstL5+orDHI5HtRlfX6/Spra0ubkt5AUlMZ3MF65AA3EZJ9KijeESo03zRbh5oHXbn5gPwott57MXMrtJ3cd0t/6Y3fHt2gHdn72f8A61B5GR0q3q0dtDdmK1UJ5a4lUBtu7k5XzCW6YqH7HcLa/bSF+ztgg7huwSUB2ZyBuUjpTcWm1vbewo1IuMZfDz2spaO72RXpFOGooHWkUb/2VZ5vIhbLKRvMQ3cHqB05Fb1n4cjdFZI/s9wcklxjG7GB39K0bOyGlXEcFjALi6cbprgkKqrjoccA56VDrPihLSR7KFBNMg2yTEcK/XjnnFdapxWsjx54mtVkoUE2rXvfW3drt6nMeI7GWxkEnklAwCyuo/dlhwGUc43Y6VgEk8nJJ711E19e6rZm3u3zE7HE2doU+rA9RkY4rIn0m7V/L2KeCQwO0EDv81YVI3d47HoYebjBQqNc60unuvmZ8bbDtzhGPzen4+wrTRnWJFlJkgQ5UseOfz4qmtpMS0bjG372OeBzmrkdpdxyAs6srICvPBA4xjsamN/M1m491ctx3dn5BZVYzgszBj8m3Pyqg9R71SkV5Q0kBIdMuVIGQc9RmjyJCxkwXHUJj5s9OMVKtpMjBypj38KxyvB6jDcHP1q22+n3GaUYt2e/fX5FeCOVoxId0ZPzIRzyDyTnn1rRKtJcpNcH92q/vH5wc9PTpx1pptlHlWomVrgcoigk44BVgoJ5z6VrWmlyzs8NwzK9suf3qggA8qI1B5z7+lOMXsZ1a0UuZtLf1s9NCvPbxJCrwuquvzPJLkqB3xgE9+KjlujaDa7E2xUCNeGOTxyeuK2EZZGktntJruNxudvJVE3ngDBwcY71Z+zm0/1EUHnBFMTyPuVW6EH5eAvSteV9H+px+3S0kuZvVJtfnuvuI7PSQsAuL0iNGw2HB3tnvg9+wzUstw1oWW3CQWpQne2TKX7NtPp05rKl1C1gkJjb7ZqDOHlwx8oEcDaWOSF9qZNcTyzJdXgywIJixhQWOAFHUjjuad0lZb/iR7Kc5c03eLvZPT0sv1ZoQXkRRp1R7gk/OWAC5/vBewz6ClFxeu7HdiNhkY6HnuT3qCS7aWN1jOxWwsjbQCPQdOBRDM8UWwcovIY9wOmaL+f3BybvlV9rPXQieSVpS2dyKOd2cbuenNV5rXzYzJHgxbC3BO5D1OMAirjWl5qTt9jXdECuQPTrznAzWnp+lwwSjzwhCcbVO5Nw6l2OOfYUcrb8u45Vo01e65l9lb/M5yBJpESFl812YeU2cMM/wsP5ZqzNbxSx/Zyd9wjBfKToM8ZOOB0rcljkjR5tLszLIxIYvhSPQoo459aZHp3ksbm+2r8m6QA8Bh1xg8496OTpv+RLxKfvfD2imuZv06IybfSXvljVo3dhw2flQY54fptGOetbggtdMV5G2neOIolzu49cZJ49qL++umgj2SJZ27AsrTAeYwHQeX1wawhq0toGe03XF1LyLqXG0dR8ijp+NO0Y+vcj99XW9le3In+ctkaU13eMjTzzrp9sQHhYcysvQqqMPy4rHn1qFgy29mJMEEmcb3cjjcfT6VFbWF3eXJmvnd5JAWBPKrwegPY+1JJG9i7TFdjdMghty46r6ZqXJv07v/I6adKlF8ukpW0UdF9+7GXbyXXlm8ZnjblY1A2rxwoAxS28NvFG033X3bUXqfxJ478U+HzgfMEYCyfP5p/hX0qG4uoVnkigw6rkBn6DP3sD1qfN/iaq9uSOi68uxOpitFuElVWmnUruOdyZ5GAuBzUFtJZxwXEt/D5zSKFgCnaA2D8zdMkVBcXFuLdY0y85wd2DndnjLN2x2FMeVTEsUqDOcs+eoPb2ApX9O/8Aw5aptp35veavZ2enbyFubaJEWOFxJIQGJUnjjkVmzxZPBIPfccVaYFAzRgrCBwW6n6e2aje5tzaC1aLZcBiXmbkkdh7YqJWfkbw5lbeWuvfXuVIhucDpnjNOlUK21BvAGcioldoySuDnqTTWkZu/X/PastLG3W/QsQ3dzbI09pN5bZAYcc45GQc5FasGjW2t2o1LTp4LJEYR30F0xREkODmF8N8rdgenSqlzqVizxN/Z0bbAdyyFl64wP3Jj4Hvk1s2tvLr/AIWuodL06O0c3UeFVyqybR8x3TN1GfWtYRTfLfnSTair3vvp2OKvUlGMZ8rotyUZVG4uKi3b3lfXuuwuqaDZ3N/ea1LqED6PDtknS2fzJsYChMAbVLsMAk1zV1qUt0DFH+5sRgQ2in5VUcqCepOTkk966fSdE1HQdJ1qXU7FJ1eOErabw4YI5LEiNiQFBzWAmq2SzGVdMhiXayjyy5ZSRgECV3TI91qprRP+G53ck73/AOGJw8m3NL/aY0eWFOacVHSKe19/MzQeKB1qW5lWe5lnjTy0kYssfHAPbgAfpUXesDuTuk2rPqu3kdZrusTLA1haYW1cBbiZBzI/3uWHt6Viwt5i9cJ0bjJHbd6nNWGs/OAlDny3OTjoB6ke2ankhso7d7RZf3YZXa4HOFIPBUc9cCtm5Sd3t0OaCp04KEVq3eTS182/MigurV4ALp9g3gBl3Y47NxgZ71dDiQLEYzkn5HP8WeTjPsKjkk0poFjLJtj6AjggcZXGCSQTmq15rSyHZYp8vdnHTjHyjqKd7btfIXK5v3Yvdv3tEi1JD5W0yOBEQdu44IOOOPSqNxNBGNkUmSclm5xz6flUSW1/qMzcEleoY4xnpgVpaV4fa8kK3aPDIp4BxggHktmpu3pFb9WU3CmuapNaatIJ5rTUY0i023ZlgxLI7sFwQNrk8k7ec9ami0u2ms1kkvRIzZEcEPQAH5hlu/8AWtOLwpZW1yj6vKsUEp2wW6fKzEcnzGGRjjoKlvNX0zTGe1toxJIoYDYPljz90bl9c1qoPedl07fgcjrqTUMPzT+1e33+8/0JNOs7Szt2kX9xH1eWR/mY8Y3Havp0psl78sn2bc424S4bIX5fRl/lXPX92WuljljEmzDE7y6tnkkHoePStWCSRI28q4WWBxudduGTcvCqcDgU1JbLSxEqLVpzfM5a2e1vXUrDXNScSRSynYf+W2MPwcYyc471FdyRzQeWk7FWO5fm3MH4wOvRv0oawa6dbS1QNK+WY7sDjnJJOOBVSMBJike1GjO1yvBOON2CeefSpbl11OiMKe8Eote9ZJeibC3At28118ydSAik5K+5PapzcTyloHQu0YDf4Agdx61T3nMjBsM3EZOR0HIz6Yqxp8pi3zXWIozyHPBz2AIqU+hpNaOTV2tv+AalorzhkuRhTyoPHzfXvirAtppLYl2VAW2tK3TjuMdR2xU8NnAtlsliaS5mAKxZPAP3WkK9M1pQ2cEMUc1+NoQARquWxxgBRzn64rVRZ51Suk2130SW9uxFZQlLQWse4AMW8vJDSA8DJHRfQVa+yW8K5lADjG2CIAtkcgMRRcX9vYKTLILYSECMPl5GHchRyM+9c63iPy5HWyt/JUHEk8h3Sufu7vTkVp7sUrmEKdas24JpPVva79f8rm9cao9tKPMEVtZuMGYn5zjj7orPOol0KaKvnzFuZpzgAnuqGsS3sxczySXju7csAW5JPGM9Pwq+Bb26RyQH95yJFIIA46ZHOeKjnb8kb+wpwsvil1Vvdb8+rKCWs813i6mMtxGRISw+br8wBbj2q/GjPcMsqkEndEEHyAnrn+VJPPDsEqL5kkgJY8hgQPlX/aFIgupQAieUgyXLADDHoOeTU9e5q22tbRSVu1vQqTveyN9mgjIIOZXBxkg8c086bLMVMo3AtkMTk59Oc9qtrdSWkRjlyzIAIYh0PU5LE5Oaz5b25AkLBFRjgL6DOc8nrQ0ur+RcXN/ClFLr3uOn1GZI5dPhjCfwFz8xY9MKegz7VlRxzquHj+UHOD164yfxqZpk2liQwzjGCABnuRjmnLdvgyeYqqBtRe7DPTjGMVD167bG8VyJ8sVrq3rqweG1WVo7hineIr/Ax67j1IxVWQxxkxsT5gJDbs4I7Dj1pJW3SfMCVPA7/U0+e3VFCRku+MMD+YIOaXojRaWu3r9xCLiQKIzhkXGAecY6DNUJXMsru3UnJq60KAKV3DH+sUnr9MVI10mxdluiSRjb5g/iP+1n9KhptWvY0TS2V7/IzkA53UwDHPf0q5Pqc8wCyMoCZKBVAHPB6VTyWy3JHb3NZtLo7miv1Vvnct6fZ2t60jXkxjRCuQCoJBzk5cjpjtmm3eoT6lJArpsgt8LZ2sfCIAegHUk45J5JquIJ5lEoTKLxuH+HU1ctrS/+1RzQpukhIkRW+UfLyCc44qk3ayVr7tbszlGPM5yak0vcUtou2tvXuWdW1O8tvEl1qFuzRXKSELngEABcMp6ggdKg1COxmtl1OBhHcTlTJaKVKqSXDhVzuAG0Hn1p+oRTy3Hn3qKjBRGI0JOAgxzksT+dUfsyEGSPLY5K4xx9auTd5X95Ntq+ln3IpwSjTafLKMYxk46qSX2W+xBSd6mwuzBQk5pgUhuVzxxmsjc0Td3lmdkUoCcny8ccjGCpqst7PJA9rIdyOcs2PmIGMKT6ZFTPFapuaeTzXH8C9z9T2qJMnEVshPc4GW/Gru+/y3JSjvy+d7W2Lel6Hcaj8ykKqn5geoGeSM8V12n6VpenkRGLzjIMbiN+WxyScY6jIzXM6WNTnlMdnP5TxHlDkZPcD1rcXT/EV9MLdpmjt14N2xG0ZO3YgGCTWlNRWvK2/vOHFyk24yrRhC12rtP/AIJuAR26usARI4wNzFQcOeu0DHIHPNY2r+IZzaC20cDZNwbqTl2x1wO3tmtOae10yA2l5chY1+QMRlnOOuOcdK4y41tHS7tpoAFkYNayIgQoF4HA6gjrmtpz5Va6je/yOXDUPaS53B1FFppvZrvbrbcmluppB9mup2Y7QC7NuYuTluuMD2FaEFhp4Elm0k32iOEzMyL+5YdFVmOCTk9u9YUOJmSQq7sclQOtbNnrFxbMJMA28abRbtnBySSW445zWUWm9dfXU7a0JqKVPR72WmpRfTrq0WNzCxBIZ2znB6hPl+6cUrSPayyToTtZtpVum3n19Kks7tbSOXcN5lLSKGycbsdOgxxSlbm4ZJZWUb85BX5WJ6ZA44zRZdB3ldqdrbX79dtStJeJOpeUlP4QEODjvgDI5psMcaxZALSEkgnlR6Ad81q2Hh/7QHXjCZYkkcehOPXFSL4be+XFrMFdj+825KcHjb05+tHLJ62uS69GN481krX7IwJbr94WlXzXfI8pfyHHWtjQtJmmH267jzHyLeJycI3QMwIPvXSWvh3S7Ar50YaVF3M4+Z2PqQMkU+6ubeGXN7MkYPyx2/3pcA5HA9RyMirjSd7y+7/M5qmOU1yUYvXeXVr+6kXViisoRLPIqnHzzScnjsozWPqevqtu7acBJPH0mnHI4wTGpxWZf6jdahctbW8fyqfkZzk/h1C4Bot7SWAC4uP3kYOGZhkA9+f8Ktz6R+8xhhlG06rvJ6qH6MywJbxhcX0jzyr0ctznrhsn+VX7awSVJAnzBuSM9AO+T1xVu5tIJZRcqqohxx0R2PGAen50xZIYkwuNjEAKvAyeCDyMVFtddfM6nVco2h7vklovISK0dMK0gYKcvnoAOwNWRpxmkG5m8t1LRvGOQBg4kPv24qNJw7eYIt0kbE+Wc7No6F8jqaQa1+5aJYhGqgAyRDHGOmeSaaS6mMvat+7v120uNmV7WZSUDImAcnnHXPNEuoRzKxZ/LYcE9h3A7Cq0jNcxefI37rdhmIOcHop7moUEUcUkeSyk5RWxn6jNK/bY0UFa8tZLTQcY3kiG5gkbjBfOR19ahit4YUaXeWYHC5BPUdx+tOuLq2kgiS2LARj96JD/AB9yM8flVRkIkO+TcSvGDx7dO1S7eptFStq3HytroWr9LKWRDZMZYioDZ4G/vwOlVPJcM4kIBGMLjj3xUZx8yscKPuuDjkdcj3qOW5UPhiWB/j6k/j7Um1uaRTSUU27dXuSEebw3ybTwOoI6GoXaJWZA2Ce/qR7DpTILe4vZNiHaD0LZwf8AdAzmt6y8JzymJ7vCRg/PubBI9gMk1Ku9ojnUp0l787eXU563guLlybYHIPUnHX64zWzaeGL29dHn3RQn/WucKBjuN3JP4Vr3Nvp1jJHHBiJwcLkqpA7biQTjNV18QoX8qe4CSRKdzjMgJ9RuqlTS+J/iYSxNaavRjZW3au7Ed5oOnxYigGXIJBAGTgccsQBn6VBaW+kJ1ZGeHB2zNwr/APbPGfSq13qenF5ZHke5kI4YYTJPToD0rnySckEjPUZ6/WlKUIvSKZrSpVZxtOpJebVrs6aW8srSOXbKuVOVWBcDcSTgEkcfhWPNqQc70D7yOrP0buRgVnDrz1pe9Q6j6KxvChGOt235lkahfbi5lLsRjLAHj8RTftU6uXzyRhgOAQfXFQUtRzPuacq7JeiFaWRiCTyO/emZOc0pPWgY60h2Oh0DSLPUJsXAYgnb8pxjg8jjrxXWadoOmxSvhCWHyhyecDtmiit6KWmh5mOnNOSUmlZaJsvW9ram2ubsQqs0e8KVGBwODj1rlrnXdRv7ZxO4AgbMYQFeRgAkg5JFFFdE9I6aehyYRKVSTl7zi1Zy1t6XMx5XuFF1dHz5nG0tL82Bnbx6cVNpscdzJLFOodY87MjJGOnNFFc61avrfc9SekZW0ta1tLehMbKD+z574ZEqOFUA4UbiASAB1/GqUqhLctjJcDOecZ4OD1ooof8AmKDbvd/a/wAiJ0DqFPAX5Rj0696mW8nhsQ0ZwQ2AfToMj0NFFJb/ACNJK6jfX3jrbGFVsrSLJKyrvlPQuxydzEYyR2rWu1FlZZthsJIXI64JwcYoorpht8jwq38RLo5u6+bMLxRfXOlQwQ2TmMzD97N1kI9N/UfhXNf6y4llblym4t1JOBzznmiis6jd0vQ9HBpew5ratyu+rs+rNC0YxxLOgAfbj254OR3qy8sgxGGIRsNtHQH2oooWwpL3hjFvICliVY5Kk5GR7VcS1t7dEeNBuIzlsnB65GehoooW6Im2lppdvYqzuXbbgLk4YrwSODzUEMSJ5rKMZXkdumc0UUPcpfB/XcbeBI7C3MaBWbcWYZyTnvzzWfsDSgtlvlJ5PtRRUy3XyNaT91+svzIioaYwMMxlc4PbvxUcjmKVI04UgEiiikap6/IrSDM5QngEj8K1bOwtnaFHXcGcA59KKKz+0zSo2oaOx02p2lrZxxrBEqqCMAZGP++SOtZ+nXlzc7UdyoBblOD1I60UV0vTbQ8un71O8tXfd6kV/GlvIzkGZipYmUlucD3Fce53szEAZPQdKKKwq7L1PRwm79EMIxS9aKKxOsQdaO9FFAAetLRRQAnY0DpRRQB//9k=" class="book-cover-img me-3" alt="Book Cover">
                        <div class="d-flex flex-column justify-content-between">
                <div class="book-condition mb-2" title="Good Condition"><i class="fa fa-star checked small-star" title="Good Condition"></i><i class="fa fa-star checked small-star" title="Good Condition"></i><i class="fa fa-star checked small-star" title="Good Condition"></i></div>
                <div class="fw-bold">Towards a European Nationality: Citizenship, Immigration and Nationality Law in the Eu</div>
                <div class="small text-muted">
                    Hansen, R. | ISBN: 9780312234706 |
                                            <span class="book-price">£3.27</span>
                        <span class="buy-direct-price">Buy Direct: £2.94</span>
                                    </div>
                <span class="align-self-start mt-2" style="background-color: #ffa500; border: none; color: white; padding: 6px 10px; border-radius: 4px; font-size: 0.85rem; cursor: pointer; white-space: nowrap;" onclick="event.stopPropagation(); addToCart('5962186')" onmouseover="this.style.backgroundColor='#ff8c00'" onmouseout="this.style.backgroundColor='#ffa500'">
                    Add to Cart
                </span>
            </div>
        </div>
        <i class="fa-solid fa-chevron-down accordion-arrow ms-3"></i>
    </button>

            </h2>
            <div id="collapseresult-1-0" class="accordion-collapse">
                <div class="accordion-body">
                    <p>
                This is an ex-library book and may have the usual library/used-book markings inside.This book has hardback covers. In fair condition, suitable as a study copy. | <a href="/advancedsearch.php?publisher=Palgrave%20Macmillan&amp;search_mode=exact" class="search-link publisher-link">Palgrave Macmillan</a> | 2001 | 600g            </p>
                <p class="text-muted small">
            ID: 5962186<br>
            Catalogue: <a href="/advancedsearch.php?category=Legal&amp;search_mode=smart" class="search-link category-link">Legal</a>        </p>
            <div id="ai-collapseresult-1-0" class="ai-description-collapse" style="max-height:0; overflow:hidden; transition:max-height 0.3s ease;">
        <div class="ai-description-content">
            <p>
                Adopting a comparative approach, the book examines the evolution of nationality law across the European Union since WWI. It explores the hypothesis that two factors, the experience of large-scale non-European immigration and the need to integrate a large and growing third country national population, have forced a convergence in European nationality law. The book accords attention to the role of gender and decolonization in reforms to nationality law.            </p>
        </div>
    </div>

        <div class="d-flex justify-content-end gap-2 align-items-center">
        <a href="#" class="text-muted share-book" data-book-number="5962186" data-title="Towards a European Nationality: Citizenship, Immigration and Nationality Law in the Eu">
            <i class="fa-solid fa-arrow-up-from-bracket"></i>
        </a>
        <a href="#" class="text-muted sticky-toggle" data-accordion-target="#collapseresult-1-0" title="Pin/Unpin Description">
            <i class="fa-solid fa-thumbtack"></i>
        </a>
        <a href="#" class="text-muted copy-details" data-title="Towards a European Nationality: Citizenship, Immigration and Nationality Law in the Eu" data-author="Hansen, R." data-isbn="9780312234706" title="Copy Title, Author, ISBN">
            <i class="fa-solid fa-copy"></i>
        </a>

            </div>
    </div>

            </div>
        </div>
        </div>
        <div class="text-center mt-3">
                <p class="text-muted">
            Showing 1–1 of 1 results.
        </p>

            </div>

                                                </div>

            <div class="back-to-top" id="backToTop" title="Back to Top">
        <i class="fa-solid fa-arrow-up"></i>
    </div>
        </main>

<div class="alert alert-warning text-center mt-4">No books found. Try a different search.</div>
